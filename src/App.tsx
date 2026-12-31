import '@fontsource/bungee';
import '@fontsource/lilita-one';
import './ui/theme/tokens.css';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { purge } from './data/retention';
import type { Gateway } from './data/gateway';
import { addGuest, backToLobby, close, hostEdit, join, launch, leave, newCode, newRoom, parseCode, seatOf, type Refused } from './data/room';
import { replay } from './domain/replay';
import type { Settings } from './domain/types';
import styles from './App.module.css';
import { t, type MessageKey } from './i18n';
import { useOnline } from './state/useOnline';
import { useBackClose } from './state/useBackClose';
import { useGame, type GameApi } from './state/useGame';
import { useStore } from './state/useStore';
import { pastGames } from './state/pastGames';
import { usePendingUpdate } from './state/update';
import { NONE, useRoom } from './state/useRoom';
import { GameScreen } from './ui/screens/GameScreen';
import { HistoryScreen } from './ui/screens/HistoryScreen';
import { HomeScreen } from './ui/screens/HomeScreen';
import { JoinScreen } from './ui/screens/JoinScreen';
import { LobbyScreen } from './ui/screens/LobbyScreen';
import { RoomNotice } from './ui/screens/RoomNotice';
import { ShareScreen } from './ui/screens/ShareScreen';
import { PastGameScreen } from './ui/screens/PastGameScreen';
import { LeaderboardScreen } from './ui/screens/LeaderboardScreen';
import { SetupScreen } from './ui/screens/SetupScreen';
import { TableScreen } from './ui/screens/TableScreen';
import { ConfirmSheet } from './ui/sheets/ConfirmSheet';
import { InstallHelpSheet, needsInstallHelp } from './ui/sheets/InstallHelpSheet';
import { useTheme } from './ui/theme/useTheme';

type Screen = 'home' | 'game' | 'setup' | 'leaderboard' | 'table' | 'history' | 'past' | 'share' | 'join' | 'room';

const ROOM_LIFETIME = 30 * 24 * 3_600_000;

const noop = () => {};

// A network that is there but leads nowhere never answers: give up and say so.
const ANSWER_TIME = 10_000;
/** `late` gets the answer that comes after giving up, to undo what it did. */
const answered = <T,>(asked: Promise<T>, late: (value: T) => void = noop) =>
  new Promise<T>((resolve, reject) => {
    let gaveUp = false;
    const timer = setTimeout(() => { gaveUp = true; reject({}); }, ANSWER_TIME);
    asked.then(
      (value) => { clearTimeout(timer); if (gaveUp) late(value); else resolve(value); },
      (error) => { clearTimeout(timer); reject(error); },
    );
  });

/** A missing network, or the code of what else went wrong, to be able to fix it. */
const failure = (error: unknown) => {
  const { code } = error as { code?: string };
  return !code || code === 'unavailable' || code.includes('network') ? t('offline') : t('failed', { code });
};

const JOIN_PROBLEMS: Record<Refused | 'offline', MessageKey> = {
  closed: 'joinClosed', started: 'joinStarted', duplicate: 'joinDuplicate', full: 'joinFull',
  blank: 'joinBlank', notAllowed: 'notAllowed', offline: 'offline',
};

export function App({ gateway }: { gateway?: Gateway }) {
  const { store, corrupted, saveFailed, startGame, updateGame, setPrefs, enterRoom, seeGame, leaveRoom, forgetHosted, quitDone } = useStore();
  const local = useGame(store.current, updateGame);
  const shared = useRoom(gateway ?? null, store.room?.code ?? null);
  const [screen, setScreen] = useState<Screen>('home');
  // What to do once the user agrees to end the current game.
  const [replacing, setReplacing] = useState<(() => void) | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => setMessage(null), [screen]);
  const networked = useOnline();
  // A room being created or joined.
  const [busy, setBusy] = useState(false);
  const codeNow = useRef(store.room?.code);
  codeNow.current = store.room?.code;
  // Online rooms are not deleted by the server (that needs a paid plan): their creator does it.
  useEffect(() => {
    if (!gateway) return;
    const old = (store.hosted ?? [])
      .filter((h) => h.code !== store.room?.code && Date.now() - h.createdAt > ROOM_LIFETIME);
    // Kept for next time when there is no network.
    for (const { code } of old)
      void gateway.signIn().then(() => gateway.remove(code)).then(() => forgetHosted(code), () => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once, at launch
  // Every game shown by the room is remembered, to end up in the past games.
  const { room } = shared;
  const inRoom = !!store.room && !!gateway;
  // Until the room answers, the last game seen there is shown, read only.
  const seen = store.room?.seen;
  const offlineApi: GameApi | null = inRoom && room === undefined && seen?.actions.length
    ? {
        game: seen, state: replay(seen), rights: NONE,
        addTurn: noop, reset: noop, addPlayer: noop, removePlayer: noop, correct: noop, undo: noop,
      }
    : null;
  // In a room there is no local game, and conversely.
  const api = inRoom ? shared.api ?? offlineApi : local;
  const gameScreen = inRoom ? 'room' : 'game';
  useEffect(() => {
    if (room) seeGame(room.game, room.status === 'closed');
  }, [room, seeGame]);
  // The host moves everyone on: back to the waiting room, or into a game. A phone left on another
  // screen would miss it, and the game would wait for a turn nobody knows about.
  const step = room && room.status !== 'closed' ? `${room.status}:${room.game.id}` : null;
  const lastStep = useRef(step);
  useEffect(() => {
    // Not when the room first answers: the app was just opened, on the home menu.
    if (lastStep.current && step && step !== lastStep.current)
      // Screens where something is being typed are left alone.
      setScreen((s) => (s === 'share' || s === 'join' || s === 'setup' ? s : 'room'));
    if (step) lastStep.current = step;
  }, [step]);
  // Names typed for a new game, kept until it starts.
  const [draft, setDraft] = useState<string[]>();
  const [pastId, setPastId] = useState<string | null>(null);
  useTheme(store.prefs.theme);
  // Reloading for an update is only safe on the home menu: nothing is being typed there.
  const update = usePendingUpdate();
  useEffect(() => {
    if (screen === 'home') update?.();
  }, [update, screen]);
  // A past game and the table start at their top; the list keeps its place when coming back.
  useLayoutEffect(() => {
    if (screen === 'past' || screen === 'table') document.documentElement.scrollTop = 0;
  }, [screen]);
  // One layer per level: home, then a screen, then what sits above it.
  useBackClose(screen !== 'home', () => setScreen('home'), 1);
  useBackClose(screen === 'leaderboard' || screen === 'table' || screen === 'past',
    () => setScreen(screen === 'past' ? 'history' : gameScreen), 2);
  useBackClose(screen === 'table', () => setScreen('leaderboard'), 3);

  const roomWarning = !inRoom || screen === 'home' ? null
    : offlineApi ? t('lastSeen')
    : shared.problem === 'offline' ? t('notSent')
    : !shared.online ? t('offline')
    : shared.problem === 'notAllowed' || shared.problem === 'duplicate' || shared.problem === 'full'
      ? t(JOIN_PROBLEMS[shared.problem]) : null;
  const warning = saveFailed ? t('saveFailed') : corrupted ? t('corrupted') : roomWarning;

  /** The host leaving closes the room for everyone, a player only gives up their seat. */
  const sendQuit = (code: string) =>
    void gateway!.signIn()
      .then((uid) => gateway!.transact(code, (r) => (seatOf(r, uid)?.role === 'host' ? close()(r) : leave(uid)(r))))
      // Without network the code stays in `toQuit`, for later.
      .then((outcome) => { if (outcome === 'ok' || outcome === 'closed') quitDone(code); }, () => {});
  const quitRoom = () => {
    const code = store.room?.code;
    if (!code || !gateway) return;
    leaveRoom();
    sendQuit(code);
  };
  // Sent again at launch and whenever the network comes back.
  const unsent = useRef(store.toQuit);
  unsent.current = store.toQuit;
  useEffect(() => {
    if (!gateway) return;
    const resend = () => unsent.current?.forEach(sendQuit);
    resend();
    window.addEventListener('online', resend);
    return () => window.removeEventListener('online', resend);
  }, [gateway]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Runs at once, or after confirmation when a game would be ended. */
  const replacingGame = (go: () => void) => {
    const unfinished = store.room || (store.current?.actions.length && !replay(store.current).winnerId);
    if (unfinished) setReplacing(() => go);
    else go();
  };
  const start = (names: string[], settings: Settings) => {
    quitRoom();
    setDraft(undefined);
    startGame(names, settings);
    setScreen('game');
  };
  const share = async (name: string) => {
    setMessage(null);
    setBusy(true);
    try {
      const uid = await answered(gateway!.signIn());
      const fresh = newRoom(uid, name, { target: 5000, opening: 750 });
      const open = (code: string) => answered(gateway!.create(code, fresh), (made) => { if (made) sendQuit(code); });
      let code = newCode();
      while (!(await open(code))) code = newCode();
      quitRoom();
      enterRoom(code, true);
      setScreen('room');
    } catch (error) {
      setMessage(failure(error));
    } finally {
      setBusy(false);
    }
  };
  const enter = async (typed: string, name: string) => {
    const code = parseCode(typed);
    if (!code) return setMessage(t('badCode'));
    setMessage(null);
    setBusy(true);
    try {
      const uid = await answered(gateway!.signIn());
      const outcome = await answered(gateway!.transact(code, join(uid, name)), (late) => {
        if (late === 'ok' && codeNow.current !== code) sendQuit(code);
      });
      if (outcome !== 'ok') return setMessage(t(JOIN_PROBLEMS[outcome]));
      if (store.room?.code !== code) {
        quitRoom();
        enterRoom(code, false);
      }
      setScreen('room');
    } catch (error) {
      setMessage(failure(error));
    } finally {
      setBusy(false);
    }
  };
  const quitToHome = () => {
    quitRoom();
    setScreen('home');
  };

  /** The host sends everyone back to the waiting room, after asking if the game is not over. */
  const nextGame = () => {
    const go = () => {
      void shared.run(backToLobby());
      setScreen('room');
    };
    if (shared.api?.state.winnerId) go();
    else setReplacing(() => go);
  };

  // A host who still has a room keeps it for the next game: nobody has to join again. To play on
  // one phone, they quit it from the waiting room.
  const hosting = inRoom && !!room && room.status !== 'closed' && room.hostId === shared.uid;
  const newGame = (otherwise: Screen) => {
    if (!hosting) setScreen(otherwise);
    else if (room!.status === 'lobby') setScreen('room');
    else nextGame();
  };

  function renderRoom() {
    const { uid } = shared;
    const code = store.room?.code;
    if (offlineApi)
      return <GameScreen api={offlineApi} onHome={() => setScreen('home')}
        onLeaderboard={() => setScreen('leaderboard')} onNewGame={nextGame} />;
    if (!code || room === undefined || !uid) return <RoomNotice text={t(networked ? 'connecting' : 'offline')} onLeave={() => setScreen('home')} />;
    if (room === null || room.status === 'closed') return <RoomNotice text={t('roomOver')} onLeave={quitToHome} />;
    if (!seatOf(room, uid)) return <RoomNotice text={t('removedByHost')} onLeave={quitToHome} />;
    if (room.status === 'lobby')
      return (
        <LobbyScreen room={room} uid={uid} code={code} onQuit={quitToHome}
          onEdit={(edit) => shared.run(hostEdit(uid, edit))}
          onAdd={(name) => void shared.run(addGuest(uid, name))} onLaunch={() => void shared.run(launch())} />
      );
    return (
      // A new game is a new screen: nothing open for the last one stays.
      <GameScreen key={room.game.id} api={shared.api!} onHome={() => setScreen('home')}
        onLeaderboard={() => setScreen('leaderboard')} onNewGame={nextGame} />
    );
  }

  /** Games that would be gone at the next launch with this duration. */
  const erasedBy = (retentionMonths: number) =>
    store.archive.length - purge({ ...store, prefs: { ...store.prefs, retentionMonths } }, Date.now()).archive.length;

  function renderScreen() {
    const inGame = screen === 'leaderboard' || screen === 'table';
    // The room may leave the game while its leaderboard or table is open.
    if (screen === 'room' || (inRoom && (screen === 'game' || (inGame && !offlineApi && room?.status !== 'playing'))))
      return renderRoom();
    if (screen === 'share')
      return <ShareScreen message={message} offline={!networked} busy={busy} onBack={() => setScreen('home')}
        onCreate={(name) => replacingGame(() => void share(name))} />;
    if (screen === 'join')
      return <JoinScreen message={message} offline={!networked} busy={busy} onBack={() => setScreen('home')}
        onJoin={(typed, name) => {
          const go = () => void enter(typed, name);
          const code = parseCode(typed);
          // Coming back to the same room ends nothing.
          if (code && code !== store.room?.code) replacingGame(go);
          else go();
        }} />;
    if (screen === 'setup')
      return (
        <SetupScreen
          onNames={setDraft}
          onHome={() => setScreen('home')}
          initialNames={draft ?? api?.state.order.map((id) => api.state.players[id]).filter((p) => !p.removed).map((p) => p.name)}
          onResume={api ? () => setScreen(gameScreen) : undefined}
          onStart={(names, settings) => replacingGame(() => start(names, settings))}
        />
      );
    if (screen === 'history')
      return (
        <HistoryScreen games={pastGames(store)} months={store.prefs.retentionMonths}
          onMonths={(retentionMonths) => setPrefs({ retentionMonths })} erasedBy={erasedBy} onBack={() => setScreen('home')}
          onOpen={(id) => { setPastId(id); setScreen('past'); }} />
      );
    const past = screen === 'past' && pastGames(store).find((g) => g.id === pastId);
    if (past) return <PastGameScreen game={past} onBack={() => setScreen('history')} />;
    if (!api || screen === 'home')
      return (
        <HomeScreen
          finished={!inRoom && !!local?.state.winnerId}
          offline={!networked}
          onResume={inRoom ? () => { if (!shared.uid) shared.retry(); setScreen('room'); }
            : api ? () => setScreen('game') : undefined}
          onShare={gateway ? () => newGame('share') : undefined}
          onJoin={gateway ? () => setScreen('join') : undefined}
          onNewGame={() => newGame('setup')}
          onHistory={() => setScreen('history')}
        />
      );
    if (screen === 'leaderboard')
      return (
        <LeaderboardScreen api={api} theme={store.prefs.theme} onTheme={(theme) => setPrefs({ theme })}
          onBack={() => setScreen(gameScreen)} onTable={() => setScreen('table')}
          onNewGame={inRoom ? nextGame : () => setScreen('setup')}
          onQuit={inRoom && api.me ? quitToHome : undefined} />
      );
    if (screen === 'table') return <TableScreen api={api} onBack={() => setScreen('leaderboard')} />;
    return <GameScreen api={api} onHome={() => setScreen('home')} onLeaderboard={() => setScreen('leaderboard')} onNewGame={() => setScreen('setup')} />;
  }

  return (
    <>
      {warning && <p role="alert" className={styles.warning}>{warning}</p>}
      {shared.writing && screen !== 'home' && <p role="status" className={styles.sending}>{t('sending')}</p>}
      {renderScreen()}
      {replacing && (
        <ConfirmSheet title={t('replaceGame')} onClose={() => setReplacing(null)}
          onConfirm={() => { setReplacing(null); replacing(); }} />
      )}
      {!store.prefs.installHelpSeen && needsInstallHelp() && (
        <InstallHelpSheet onClose={() => setPrefs({ installHelpSeen: true })} />
      )}
    </>
  );
}
