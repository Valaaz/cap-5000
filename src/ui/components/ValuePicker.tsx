import { useState } from 'react';
import { STEP } from '../../domain/validate';
import { t } from '../../i18n';
import { Button } from './Button';
import { Sheet } from './Sheet';
import styles from './ValuePicker.module.css';

type Props = {
  title: string;
  value: number;
  step: number;
  presets: number[];
  hint: string;
  error: (value: number) => string | null;
  onConfirm: (value: number) => void;
  onClose: () => void;
};

export function ValuePicker({ title, value, step, presets, hint, error, onConfirm, onClose }: Props) {
  const [draft, setDraft] = useState(String(value));
  const number = Number(draft);
  const message = error(number);
  const set = (n: number) => setDraft(String(n));

  return (
    <Sheet title={title} onClose={onClose}>
      <div className={styles.stepper}>
        <Button className={styles.round} aria-label={t('decrease')}
          onClick={() => set(Math.max(STEP, Math.ceil(number / step) * step - step))}>−</Button>
        <input
          className={`${styles.field} ${message ? styles.invalid : ''}`}
          aria-label={title}
          inputMode="numeric"
          value={draft}
          onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 5))}
        />
        <Button className={styles.round} aria-label={t('increase')}
          onClick={() => set(Math.floor(number / step) * step + step)}>+</Button>
      </div>
      <div role="status" className={message ? styles.error : styles.hint}>{message ?? hint}</div>
      <div className={styles.presets}>
        {presets.map((preset) => (
          <Button key={preset} variant={preset === number ? 'primary' : 'neutral'} className={styles.preset}
            onClick={() => set(preset)}>{preset}</Button>
        ))}
      </div>
      <Button variant="primary" disabled={!!message} onClick={() => onConfirm(number)}>{t('confirm')}</Button>
    </Sheet>
  );
}
