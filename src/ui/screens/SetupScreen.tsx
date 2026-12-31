import { useEffect, useRef, useState } from 'react';
import type { Settings } from '../../domain/types';
import { MAX_PLAYERS, namesError } from '../../domain/validate';
import { t, type MessageKey } from '../../i18n';
import { Button } from '../components/Button';
import { SortableList } from '../components/SortableList';
import { GameSettings } from '../components/GameSettings';
import { HomeButton } from '../components/HomeButton';
import { TopBar } from '../components/TopBar';
import styles from './SetupScreen.module.css';

const NAME_ERRORS: Record<NonNullable<ReturnType<typeof namesError>>, MessageKey> = {
  tooFew: 'errorTooFew',
  tooMany: 'errorTooMany',
  blank: 'errorBlank',
  duplicate: 'errorDuplicate',
};

const row = (name = '') => ({ id: crypto.randomUUID(), name });

type Props = {
  initialNames?: string[];
  onStart: (names: string[], settings: Settings) => void;
  onResume?: () => void;
  onNames?: (names: string[]) => void;
  onHome?: () => void;
};

export function SetupScreen({ initialNames = [], onStart, onResume, onNames, onHome }: Props) {
  const [players, setPlayers] = useState(() =>
    (initialNames.length ? initialNames : ['', '']).map((n) => row(n)),
  );
  const [settings, setSettings] = useState<Settings>({ target: 5000, opening: 750 });

  const names = players.map((p) => p.name);
  // Only a list the user touched is kept: an untouched one follows the current game.
  const proposed = useRef(players);
  useEffect(() => {
    if (players !== proposed.current) onNames?.(players.map((p) => p.name));
  }, [players, onNames]);
  const error = namesError(names);
  const rename = (id: string, name: string) =>
    setPlayers((all) => all.map((p) => (p.id === id ? { ...p, name } : p)));
  const label = (name: string, index: number) => name.trim() || t('nameOf', { n: index + 1 });

  return (
    <main className={styles.screen}>
      <TopBar title={t('newGame')} leading={onHome && <HomeButton onClick={onHome} />} />
      <GameSettings value={settings} onChange={setSettings} />

      <h2 className={styles.subtitle}>{t('playOrder')}</h2>
      <SortableList
        items={players}
        label={(p, i) => label(p.name, i)}
        onReorder={setPlayers}
        renderItem={(player, index) => (
          <>
            <input
              className={styles.name}
              aria-label={t('nameOf', { n: index + 1 })}
              placeholder={t('playerName')}
              value={player.name}
              maxLength={16}
              onChange={(e) => rename(player.id, e.target.value)}
            />
            <button type="button" className={styles.remove}
              aria-label={t('remove', { name: label(player.name, index) })}
              onClick={() => setPlayers((all) => all.filter((p) => p.id !== player.id))}>×</button>
          </>
        )}
      />
      {players.length < MAX_PLAYERS && (
        <button type="button" className={styles.add} onClick={() => setPlayers((all) => [...all, row()])}>
          {t('addPlayer')}
        </button>
      )}

      <div className={styles.footer}>
        {error && <div role="status" className={styles.error}>{t(NAME_ERRORS[error])}</div>}
        <Button variant="primary" disabled={!!error} onClick={() => onStart(names, settings)}>{t('start')}</Button>
        {onResume && <Button onClick={onResume}>{t('resume')}</Button>}
      </div>
    </main>
  );
}
