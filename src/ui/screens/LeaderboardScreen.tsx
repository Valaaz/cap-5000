import { useState } from 'react';
import type { Entry, GameState } from '../../domain/types';
import { t } from '../../i18n';
import type { ThemePref } from '../../data/storage';
import type { GameApi } from '../../state/useGame';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { TopBar } from '../components/TopBar';
import { ZombieBanner } from '../components/ZombieBanner';
import { SettingsSheet } from '../sheets/SettingsSheet';
import styles from './LeaderboardScreen.module.css';

const LAST_TURNS = 5;

function describeEntry(state: GameState, { action, refused, resets }: Entry) {
  const name = state.players[action.playerId].name;
  if (action.type === 'reset') return [t('resetLine', { name }), '0'];
  if (action.type === 'addPlayer') return [t('addedLine', { name }), ''];
  if (action.type === 'removePlayer') return [t('removedLine', { name }), ''];
  const victims = resets.map((id) => t('resetLine', { name: state.players[id].name }));
  const label = [name, refused ? t('refused') : '', ...victims].filter(Boolean).join(', ');
  return [label, refused || !action.points ? '0' : `+${action.points}`];
}

type Props = {
  api: GameApi;
  theme: ThemePref;
  onTheme: (theme: ThemePref) => void;
  onBack: () => void;
  onTable: () => void;
  onNewGame: () => void;
  onQuit?: () => void;
};

export function LeaderboardScreen({ api, theme, onTheme, onBack, onTable, onNewGame, onQuit }: Props) {
  const { state } = api;
  const [settings, setSettings] = useState(false);
  const current = state.players[state.currentPlayerId];
  const ranking = state.order
    .map((id) => state.players[id])
    .filter((p) => !p.removed)
    .sort((a, b) => b.total - a.total);
  const history = state.log.filter((e) => !e.ignored).slice(-LAST_TURNS).reverse();

  const detail = (p: (typeof ranking)[number]) => {
    if (state.winnerId) return p.id === state.winnerId ? t('wonDetail') : '';
    // Gaps are counted from the player holding the phone, or from the one playing.
    const reference = api.me ? state.players[api.me] : current;
    if (p.id === current.id) return !api.me || api.me === current.id ? t('you') : t('isPlaying');
    if (p.id === api.me) return t('isYou');
    if (!p.opened) return t('stillClosed');
    const gap = p.total - reference.total;
    if (!gap) return t('level');
    return t(gap > 0 ? 'aheadBy' : 'behindBy', { value: Math.abs(gap) });
  };

  return (
    <main className={styles.screen}>
      <TopBar title={t('leaderboard')}>
        <Button variant="pill" onClick={onBack}>{t('back')}</Button>
      </TopBar>
      <ZombieBanner state={state} target={api.game.settings.target} />
      <Card>
        <ol className={styles.ranking}>
          {ranking.map((p) => (
            <li key={p.id}>
              <span className={styles.order}>{state.order.filter((id) => !state.players[id].removed).indexOf(p.id) + 1}</span>
              <div className={styles.who}>
                <div className={styles.name}>{p.name}</div>
                <div className={styles.muted}>{detail(p)}</div>
              </div>
              <div className={styles.score}>{p.total}</div>
            </li>
          ))}
        </ol>
      </Card>

      {history.length > 0 && (
        <>
          <h2 className={styles.subtitle}>{t('lastTurns')}</h2>
          <Card>
            <ul className={styles.history}>
              {history.map((entry) => {
                const [label, value] = describeEntry(state, entry);
                return (
                  <li key={entry.action.id} className={entry.refused || entry.resets.length || entry.action.type === 'reset' ? styles.bad : ''}>
                    <span>{label}</span>
                    <span>{value}</span>
                  </li>
                );
              })}
            </ul>
          </Card>
        </>
      )}

      <div className={styles.actions}>
        <Button variant="primary" onClick={onTable}>{t('seeTable')}</Button>
        <Button onClick={() => setSettings(true)}>{t('settings')}</Button>
      </div>

      {settings && (
        <SettingsSheet api={api} theme={theme} onTheme={onTheme} onNewGame={onNewGame} onQuit={onQuit}
          onClose={() => setSettings(false)} />
      )}
    </main>
  );
}
