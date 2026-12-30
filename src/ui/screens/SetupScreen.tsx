import { useEffect, useState } from 'react';
import type { Settings } from '../../domain/types';
import { MAX_PLAYERS, namesError, pointsError } from '../../domain/validate';
import { t, type MessageKey } from '../../i18n';
import { readDraft, writeDraft } from '../../state/setupDraft';
import { Button } from '../components/Button';
import { SortableList } from '../components/SortableList';
import { ValuePicker } from '../components/ValuePicker';
import styles from './SetupScreen.module.css';

const NAME_ERRORS: Record<NonNullable<ReturnType<typeof namesError>>, MessageKey> = {
  tooFew: 'errorTooFew',
  tooMany: 'errorTooMany',
  blank: 'errorBlank',
  duplicate: 'errorDuplicate',
};

const row = (name = '') => ({ id: crypto.randomUUID(), name });

function valueError(value: number) {
  if (!value || pointsError(value) === 'empty') return t('errorEmpty');
  return pointsError(value) ? t('errorMultiple') : null;
}

type Props = {
  initialNames?: string[];
  onStart: (names: string[], settings: Settings) => void;
  onResume?: () => void;
};

export function SetupScreen({ initialNames = [], onStart, onResume }: Props) {
  const [players, setPlayers] = useState(() =>
    (readDraft() ?? (initialNames.length ? initialNames : ['', ''])).map((n) => row(n)),
  );
  const [settings, setSettings] = useState<Settings>({ target: 5000, opening: 750 });
  const [picking, setPicking] = useState<keyof Settings | null>(null);

  const names = players.map((p) => p.name);
  useEffect(() => writeDraft(names));
  useEffect(() => () => writeDraft(null), []);
  const error = namesError(names);
  const rename = (id: string, name: string) =>
    setPlayers((all) => all.map((p) => (p.id === id ? { ...p, name } : p)));
  const label = (name: string, index: number) => name.trim() || t('nameOf', { n: index + 1 });

  const target = picking === 'target';

  return (
    <main className={styles.screen}>
      <h1 className={styles.title}>{t('newGame')}</h1>
      <div className={styles.settings}>
        {(['target', 'opening'] as const).map((key) => (
          <button key={key} type="button" className={styles.setting} onClick={() => setPicking(key)}>
            {t(key === 'target' ? 'targetLabel' : 'openingLabel')}
            <span className={`${styles.value} ${settings[key] >= 10000 ? styles.long : ''}`}>
              {settings[key]}
              <svg className={styles.pencil} width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M3 17.2V21h3.8L17.9 9.9l-3.8-3.8zM20.7 7a1 1 0 0 0 0-1.4l-2.3-2.3a1 1 0 0 0-1.4 0l-1.8 1.8 3.7 3.7z" />
              </svg>
            </span>
          </button>
        ))}
      </div>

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

      {picking && (
        <ValuePicker
          title={t(target ? 'targetLabel' : 'openingLabel')}
          hint={t(target ? 'targetHint' : 'openingHint')}
          value={settings[picking]}
          step={target ? 100 : 50}
          presets={target ? [3000, 5000, 10000] : [500, 750, 1000]}
          error={(v) =>
            valueError(v) ??
            (target && v < settings.opening ? t('errorBelowOpening', { value: settings.opening }) : null) ??
            (!target && v > settings.target ? t('errorAboveTarget', { value: settings.target }) : null)
          }
          onConfirm={(v) => {
            setSettings((s) => ({ ...s, [picking]: v }));
            setPicking(null);
          }}
          onClose={() => setPicking(null)}
        />
      )}
    </main>
  );
}
