import { useEffect, useState } from 'react';
import { diff, undoLast } from '../../domain/edit';
import { insights } from '../../domain/insights';
import { resetBy } from '../../domain/resetBy';
import { replay } from '../../domain/replay';
import { currentRound } from '../../domain/rounds';
import { t } from '../../i18n';
import { justRecorded, type GameApi } from '../../state/useGame';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { TopBar } from '../components/TopBar';
import { Track } from '../components/Track';
import { ZombieBanner } from '../components/ZombieBanner';
import { ChangeList } from '../sheets/ChangeList';
import { ConfirmSheet } from '../sheets/ConfirmSheet';
import { PlayerPickerSheet } from '../sheets/PlayerPickerSheet';
import { ScoreSheet } from '../sheets/ScoreSheet';
import { WinnerSheet } from '../sheets/WinnerSheet';
import { undoTitle } from '../sheets/undoTitle';
import styles from './GameScreen.module.css';

// Past this many players the dots pile up: keep only me, my target and my threat.
const TRACK_LIMIT = 6;

type Sheet = 'score' | 'view' | 'reset' | 'undo' | 'lost' | { confirmReset: string } | null;

type Props = { api: GameApi; onHome: () => void; onLeaderboard: () => void; onNewGame: () => void };

export function GameScreen({ api, onHome, onLeaderboard, onNewGame }: Props) {
  const { state, game, rights, me } = api;
  const [viewed, setViewed] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [winnerSeen, setWinnerSeen] = useState(false);

  const [dropped, setDropped] = useState(false);

  // Any new or undone action hands the screen back to whoever's turn it is. A panel opened before
  // was about another turn: another phone moved the game, so it closes without writing.
  const lastMove = `${game.actions.length}:${game.actions.at(-1)?.id}:${game.corrections?.length ?? 0}`;
  useEffect(() => {
    setViewed(null);
    setWinnerSeen(false);
    setDropped(!!sheet && sheet !== 'view');
    setSheet(null);
  }, [lastMove]); // eslint-disable-line react-hooks/exhaustive-deps -- only when the game moves

  // A player always looks at their own figures, whoever is playing.
  const id = me ?? (viewed && !state.players[viewed]?.removed ? viewed : (state.winnerId ?? state.currentPlayerId));
  const player = state.players[id];
  const active = state.order.map((p) => state.players[p]).filter((p) => !p.removed);
  const { remaining, ahead, behind } = insights(state, game.settings, id);
  const target = ahead[0];
  const threat = behind[0];
  const name = (playerId: string) => state.players[playerId].name;
  const over = !!state.winnerId;
  // The sentence around the name, so that the name alone can be highlighted.
  const sentence = state.winnerId
    ? id === state.winnerId ? 'winner' : me ? 'yourScore' : 'viewOf'
    : me ? 'yourScore' : id === state.currentPlayerId ? 'turnOf' : 'viewOf';
  const removed = !!me && player.removed;
  const resetter = api.self ? resetBy(state, api.self) : null;
  const lastAction = game.actions.at(-1);
  const lastPoints = lastAction?.type === 'turn' ? `+${lastAction.points}` : t('resetToZero');
  const [before, after] = t(sentence, { name: '\n' }).split('\n');
  const close = () => setSheet(null);
  // A second tap on "Valider" can land here: no question right after a score.
  // A player's button appears once their score is in: the panel's own guard is enough.
  const enters = !api.entersFor || api.entersFor(id);
  // In a shared game the host only takes back what they noted or corrected.
  const undoShown = !api.entersFor || lastAction?.author === 'host' || !!game.corrections?.length;
  const askUndo = () => { if (me || !justRecorded(game)) setSheet('undo'); };

  const onTrack = active.length <= TRACK_LIMIT
    ? active
    : active.filter((p) => p.id === id || p.id === target?.playerId || p.id === threat?.playerId);

  return (
    <main className={styles.screen}>
      <TopBar title={t('appName')} leading={
        <button type="button" className={styles.home} aria-label={t('home')} onClick={onHome}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 3 2 12h3v8h5v-6h4v6h5v-8h3z" />
          </svg>
        </button>
      }>
        <Button variant="pill" onClick={onLeaderboard}>{t('leaderboard')}</Button>
      </TopBar>

      <ZombieBanner state={state} target={game.settings.target} />
      {dropped && !sheet && <p role="status" className={`${styles.banner} ${styles.alert}`}>{t('movedOn')}</p>}
      {resetter && <p role="status" className={`${styles.banner} ${styles.alert}`}>{t('youWereReset', { name: name(resetter) })}</p>}
      {removed && <p className={`${styles.banner} ${styles.alert}`}>{t('removedByHost')}</p>}
      {me && !removed && !over && (
        <p className={`${styles.banner} ${state.currentPlayerId === me ? styles.mine : ''}`}>
          {state.currentPlayerId === me ? t('yourTurn') : t('turnOf', { name: name(state.currentPlayerId) })}
        </p>
      )}

      <div className={styles.hero}>
        {/* The number is that of the turn being played: it says nothing about someone else. */}
        {(me || state.winnerId || id === state.currentPlayerId) && (
          <div className={styles.turnNumber}>{t('turnNumber', { n: currentRound(state) })}</div>
        )}
        <button type="button" className={styles.who} disabled={!!me} onClick={() => setSheet('view')}>
          {before}
          <span className={styles.name}>{player.name}</span>
          {after}
        </button>
        <div className={styles.total}>{player.total}</div>
        {!over && (
          <div>
            {player.opened
              ? t('remaining', { value: remaining, target: game.settings.target })
              : t('notOpened', { value: game.settings.opening })}
          </div>
        )}
      </div>

      <Track players={onTrack} currentId={id} target={game.settings.target} />

      {!over && (
        <Card>
          <div className={styles.fact}>
            <div>
              <div>{target ? t('toReset', { name: name(target.playerId) }) : t('noOneAhead')}</div>
              <div className={styles.muted}>
                {target ? t('hasPoints', { name: name(target.playerId), value: state.players[target.playerId].total }) : t('noTarget')}
              </div>
            </div>
            <div className={styles.gap}>{target?.gap ?? '—'}</div>
          </div>
          <div className={`${styles.fact} ${styles.threat}`}>
            <div>
              <div>{threat ? t('threatens', { name: name(threat.playerId) }) : t('noThreat')}</div>
              <div className={styles.muted}>{threat ? t('withExactly') : t('nooneBehind')}</div>
            </div>
            <div className={styles.gap}>{threat?.gap ?? '—'}</div>
          </div>
        </Card>
      )}

      {me ? (
        <div className={styles.actions}>
          {rights.record ? (
            <>
              <Button variant="primary" onClick={() => setSheet('score')}>{t('noteScore')}</Button>
              <div className={styles.pair}>
                <Button variant="warning" onClick={() => setSheet('lost')}>{t('lostTurn')}</Button>
                <Button variant="danger" disabled={!active.some((p) => p.total > 0)} onClick={() => setSheet('reset')}>{t('resetToZero')}</Button>
              </div>
            </>
          ) : !over && !removed && <p className={styles.wait}>{t('buttonsLater')}</p>}
          {rights.undo && <Button onClick={askUndo}>{t('undoMine', { points: lastPoints })}</Button>}
        </div>
      ) : (
        <div className={styles.actions}>
          {enters ? (
            <Button variant="primary" disabled={over || !rights.record} onClick={() => setSheet('score')}>{t('noteScore')}</Button>
          ) : !over && !api.entersFor!(state.currentPlayerId) && (
            <p className={styles.wait}>{t('isNoting', { name: name(state.currentPlayerId) })}</p>
          )}
          <div className={!enters ? styles.actions : undoShown ? styles.row : styles.pair}>
            {enters && (
              <>
                <Button variant="warning" disabled={over || !rights.record} onClick={() => setSheet('lost')}>{t('lostTurn')}</Button>
                <Button variant="danger" disabled={over || !rights.reset || !active.some((p) => p.total > 0)} onClick={() => setSheet('reset')}>{t('resetToZero')}</Button>
              </>
            )}
            {undoShown && <Button disabled={!rights.undo} onClick={askUndo}>{t('undo')}</Button>}
          </div>
        </div>
      )}

      {sheet === 'score' && rights.record && (
        <ScoreSheet state={state} settings={game.settings} playerId={id} onClose={close}
          onConfirm={(points) => { api.addTurn(id, points); close(); }} />
      )}
      {sheet === 'lost' && rights.record && (
        <ConfirmSheet title={t('confirmLost', { name: player.name })} onClose={close}
          onConfirm={() => { api.addTurn(id, 0); close(); }} />
      )}
      {sheet === 'view' && (
        <PlayerPickerSheet title={t('whoToShow')} players={active} onClose={close}
          onPick={(p) => { setViewed(p); close(); }} />
      )}
      {sheet === 'reset' && (
        <PlayerPickerSheet title={t('whoToReset')} players={active.filter((p) => p.total > 0)} onClose={close}
          onPick={(p) => setSheet({ confirmReset: p })} />
      )}
      {typeof sheet === 'object' && sheet && (
        <ConfirmSheet title={t('confirmReset', { name: name(sheet.confirmReset) })} onClose={close}
          onConfirm={() => { api.reset(sheet.confirmReset); close(); }} />
      )}
      {sheet === 'undo' && (
        <ConfirmSheet title={undoTitle(game, state)} onClose={close}
          onConfirm={() => { api.undo(); close(); }}>
          {/* A correction has no name of its own: show what taking it back would change. */}
          {!!game.corrections?.length && <ChangeList game={game} changes={diff(state, replay(undoLast(game)))} />}
        </ConfirmSheet>
      )}
      {over && !winnerSeen && !sheet && (
        <WinnerSheet name={name(state.winnerId!)} onNewGame={!me && rights.managePlayers ? onNewGame : undefined}
          onUndo={!me && rights.undo ? askUndo : undefined}
          onClose={() => setWinnerSeen(true)} />
      )}
    </main>
  );
}
