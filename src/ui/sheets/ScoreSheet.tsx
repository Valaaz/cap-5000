import { useState } from 'react';
import { pointsError } from '../../domain/validate';
import type { GameState, PlayerId, Settings } from '../../domain/types';
import { t } from '../../i18n';
import { Button } from '../components/Button';
import { NumberPad } from '../components/NumberPad';
import { Sheet } from '../components/Sheet';
import styles from './ScoreSheet.module.css';

type Props = {
  state: GameState;
  settings: Settings;
  playerId: PlayerId;
  onConfirm: (points: number) => void;
  onClose: () => void;
};

export function ScoreSheet({ state, settings, playerId, onConfirm, onClose }: Props) {
  const [draft, setDraft] = useState('');
  const player = state.players[playerId];
  const points = Number(draft);
  const invalid = !!pointsError(points);
  const total = player.total + points;
  // Not enough to open: that turn is noted with "Tour perdu".
  const short = !player.opened && points > 0 && points < settings.opening;
  const reset = Object.values(state.players).filter(
    (p) => p.id !== playerId && !p.removed && points > 0 && p.total === total,
  );

  // Anything but the plain new total deserves to be noticed.
  let warning: string | null = null;
  if (invalid) warning = t('errorMultiple');
  else if (total > settings.target) warning = t('willExceed', { target: settings.target });
  else if (draft && short)
    warning = t('willNotOpen', { value: settings.opening });
  else if (reset.length) warning = t('willReset', { value: total, names: reset.map((p) => p.name).join(', ') });

  const change = (value: string) => setDraft(value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 5));

  return (
    <Sheet title={t('pointsOf', { name: player.name })} onClose={onClose}>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          if (draft && !invalid && !short) onConfirm(points);
        }}
      >
        {/* inputMode none: the pad below replaces the phone keyboard, a computer keyboard still types. */}
        <input className={styles.value} inputMode="none" autoFocus aria-label={t('pointsOf', { name: player.name })}
          placeholder="0" value={draft} onChange={(e) => change(e.target.value)} />
        <div role="status" className={draft && warning ? styles.error : styles.preview}>
          {warning ?? t('newTotal', { value: total })}
        </div>
        <NumberPad onKey={(key) => change(draft + key)} onErase={() => setDraft(draft.slice(0, -1))} />
        <Button type="submit" variant="primary" disabled={!draft || invalid || short}>{t('confirm')}</Button>
      </form>
    </Sheet>
  );
}
