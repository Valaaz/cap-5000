import { useState } from 'react';
import type { ThemePref } from '../../data/storage';
import { MAX_PLAYERS, MIN_PLAYERS, normalizeName } from '../../domain/validate';
import { t, type MessageKey } from '../../i18n';
import type { GameApi } from '../../state/useGame';
import { Button } from '../components/Button';
import { Sheet } from '../components/Sheet';
import { ConfirmSheet } from './ConfirmSheet';
import styles from './SettingsSheet.module.css';

const THEMES: [ThemePref, MessageKey][] = [
  ['light', 'themeLight'],
  ['dark', 'themeDark'],
  ['system', 'themeSystem'],
];

type Props = {
  api: GameApi;
  theme: ThemePref;
  onTheme: (theme: ThemePref) => void;
  onNewGame: () => void;
  onClose: () => void;
  /** A player of a shared game may leave at any time. */
  onQuit?: () => void;
};

export function SettingsSheet({ api, theme, onTheme, onNewGame, onClose, onQuit }: Props) {
  const [quitting, setQuitting] = useState(false);
  const [name, setName] = useState('');
  const [removing, setRemoving] = useState<string | null>(null);
  const { state } = api;
  const active = state.order.map((id) => state.players[id]).filter((p) => !p.removed);
  const full = active.length >= MAX_PLAYERS;
  const taken = active.some((p) => normalizeName(p.name) === normalizeName(name));
  const canAdd = !!name.trim() && !full && !taken;
  const refusal = full ? t('errorTooMany') : taken ? t('errorDuplicate') : null;

  if (quitting && onQuit)
    return <ConfirmSheet title={t('quitAsPlayer')} onClose={() => setQuitting(false)} onConfirm={onQuit} />;

  if (removing)
    return (
      <ConfirmSheet title={`${t('remove', { name: state.players[removing].name })} ?`}
        onClose={() => setRemoving(null)}
        onConfirm={() => { api.removePlayer(removing); setRemoving(null); }} />
    );

  return (
    <Sheet title={t('settings')} onClose={onClose}>
      <div>{t('theme')}</div>
      <div className={styles.themes}>
        {THEMES.map(([value, label]) => (
          <Button key={value} variant={value === theme ? 'primary' : 'neutral'} aria-pressed={value === theme}
            onClick={() => onTheme(value)}>{t(label)}</Button>
        ))}
      </div>

      {/* A finished game records nothing more: changing its players would do nothing. */}
      {!state.winnerId && api.rights.managePlayers && (
        <>
          <div>{t('players')}</div>
          <ul className={styles.players}>
            {active.map((p) => (
              <li key={p.id}>
                <span>{p.name}</span>
                <button type="button" className={styles.remove} aria-label={t('remove', { name: p.name })}
                  disabled={active.length <= MIN_PLAYERS} onClick={() => setRemoving(p.id)}>×</button>
              </li>
            ))}
          </ul>
          <form
            className={styles.add}
            onSubmit={(e) => {
              e.preventDefault();
              if (!canAdd) return;
              api.addPlayer(name);
              setName('');
            }}
          >
            <input className={styles.field} aria-label={t('playerName')} placeholder={t('playerName')} maxLength={16}
              value={name} onChange={(e) => setName(e.target.value)} />
            <Button type="submit" disabled={!canAdd}>{t('addPlayer')}</Button>
          </form>
          {refusal && <div role="status" className={styles.refusal}>{refusal}</div>}
        </>
      )}

      {!api.me && api.rights.managePlayers && <Button variant="danger" onClick={onNewGame}>{t('abandon')}</Button>}
      {onQuit && <Button variant="danger" onClick={() => setQuitting(true)}>{t('quit')}</Button>}
    </Sheet>
  );
}
