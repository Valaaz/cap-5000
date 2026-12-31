import { useState } from 'react';
import type { Settings } from '../../domain/types';
import { pointsError } from '../../domain/validate';
import { t } from '../../i18n';
import { ValuePicker } from './ValuePicker';
import styles from './GameSettings.module.css';

function valueError(value: number) {
  if (!value || pointsError(value) === 'empty') return t('errorEmpty');
  return pointsError(value) ? t('errorMultiple') : null;
}

/** The target and the opening score, each changed in its own panel. */
export function GameSettings({ value, onChange }: { value: Settings; onChange: (settings: Settings) => void }) {
  const [picking, setPicking] = useState<keyof Settings | null>(null);
  const target = picking === 'target';

  return (
    <>
      <div className={styles.settings}>
        {(['target', 'opening'] as const).map((key) => (
          <button key={key} type="button" className={styles.setting} onClick={() => setPicking(key)}>
            {t(key === 'target' ? 'targetLabel' : 'openingLabel')}
            <span className={`${styles.value} ${value[key] >= 10000 ? styles.long : ''}`}>
              {value[key]}
              <svg className={styles.pencil} width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M3 17.2V21h3.8L17.9 9.9l-3.8-3.8zM20.7 7a1 1 0 0 0 0-1.4l-2.3-2.3a1 1 0 0 0-1.4 0l-1.8 1.8 3.7 3.7z" />
              </svg>
            </span>
          </button>
        ))}
      </div>

      {picking && (
        <ValuePicker
          title={t(target ? 'targetLabel' : 'openingLabel')}
          hint={t(target ? 'targetHint' : 'openingHint')}
          value={value[picking]}
          step={target ? 100 : 50}
          presets={target ? [3000, 5000, 10000] : [500, 750, 1000]}
          error={(v) =>
            valueError(v) ??
            (target && v < value.opening ? t('errorBelowOpening', { value: value.opening }) : null) ??
            (!target && v > value.target ? t('errorAboveTarget', { value: value.target }) : null)
          }
          onConfirm={(v) => {
            onChange({ ...value, [picking]: v });
            setPicking(null);
          }}
          onClose={() => setPicking(null)}
        />
      )}
    </>
  );
}
