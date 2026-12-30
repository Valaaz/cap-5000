import '@fontsource/bungee';
import '@fontsource/lilita-one';
import './ui/theme/tokens.css';

import { useEffect, useLayoutEffect, useState } from 'react';
import { purge } from './data/retention';
import { replay } from './domain/replay';
import type { Settings } from './domain/types';
import styles from './App.module.css';
import { t } from './i18n';
import { useBackClose } from './state/useBackClose';
import { useGame } from './state/useGame';
import { useStore } from './state/useStore';
import { pastGames } from './state/pastGames';
import { usePendingUpdate } from './state/update';
import { GameScreen } from './ui/screens/GameScreen';
import { HistoryScreen } from './ui/screens/HistoryScreen';
import { HomeScreen } from './ui/screens/HomeScreen';
import { PastGameScreen } from './ui/screens/PastGameScreen';
import { LeaderboardScreen } from './ui/screens/LeaderboardScreen';
import { SetupScreen } from './ui/screens/SetupScreen';
import { TableScreen } from './ui/screens/TableScreen';
import { ConfirmSheet } from './ui/sheets/ConfirmSheet';
import { InstallHelpSheet, needsInstallHelp } from './ui/sheets/InstallHelpSheet';
import { useTheme } from './ui/theme/useTheme';

type Screen = 'home' | 'game' | 'setup' | 'leaderboard' | 'table' | 'history' | 'past';

export function App() {
  const { store, corrupted, saveFailed, startGame, updateGame, setPrefs } = useStore();
  const api = useGame(store.current, updateGame);
  const [screen, setScreen] = useState<Screen>('home');
  const [replacing, setReplacing] = useState<{ names: string[]; settings: Settings } | null>(null);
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
  useBackClose(screen !== 'home', () => setScreen('home'));
  useBackClose(screen === 'leaderboard' || screen === 'table' || screen === 'past',
    () => setScreen(screen === 'past' ? 'history' : 'game'));
  useBackClose(screen === 'table', () => setScreen('leaderboard'));

  const warning = saveFailed ? t('saveFailed') : corrupted ? t('corrupted') : null;

  const start = (names: string[], settings: Settings) => {
    startGame(names, settings);
    setReplacing(null);
    setScreen('game');
  };
  /** Games that would be gone at the next launch with this duration. */
  const erasedBy = (retentionMonths: number) =>
    store.archive.length - purge({ ...store, prefs: { ...store.prefs, retentionMonths } }, Date.now()).archive.length;

  function renderScreen() {
    if (screen === 'setup')
      return (
        <SetupScreen
          initialNames={api?.state.order.map((id) => api.state.players[id]).filter((p) => !p.removed).map((p) => p.name)}
          onResume={api ? () => setScreen('game') : undefined}
          onStart={(names, settings) => {
            const unfinished = store.current?.actions.length && !replay(store.current).winnerId;
            if (unfinished) setReplacing({ names, settings });
            else start(names, settings);
          }}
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
          onResume={api ? () => setScreen('game') : undefined}
          onNewGame={() => setScreen('setup')}
          onHistory={() => setScreen('history')}
        />
      );
    if (screen === 'leaderboard')
      return (
        <LeaderboardScreen api={api} theme={store.prefs.theme} onTheme={(theme) => setPrefs({ theme })}
          onBack={() => setScreen('game')} onTable={() => setScreen('table')} onNewGame={() => setScreen('setup')} />
      );
    if (screen === 'table') return <TableScreen api={api} onBack={() => setScreen('leaderboard')} />;
    return <GameScreen api={api} onHome={() => setScreen('home')} onLeaderboard={() => setScreen('leaderboard')} onNewGame={() => setScreen('setup')} />;
  }

  return (
    <>
      {warning && <p role="alert" className={styles.warning}>{warning}</p>}
      {renderScreen()}
      {replacing && screen === 'setup' && (
        <ConfirmSheet title={t('replaceGame')} onClose={() => setReplacing(null)}
          onConfirm={() => start(replacing.names, replacing.settings)} />
      )}
      {!store.prefs.installHelpSeen && needsInstallHelp() && (
        <InstallHelpSheet onClose={() => setPrefs({ installHelpSeen: true })} />
      )}
    </>
  );
}
