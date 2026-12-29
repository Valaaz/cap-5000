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
  const reset = Object.values(state.players).filter(
    (p) => p.id !== playerId && !p.removed && points > 0 && p.total === total,
  );

  let preview = t('newTotal', { value: total });
  if (invalid) preview = t('errorMultiple');
  else if (total > settings.target) preview = t('willExceed', { target: settings.target });
  else if (!player.opened && points > 0 && points < settings.opening)
    preview = t('willNotOpen', { value: settings.opening });
  else if (reset.length) preview = t('willReset', { value: total, names: reset.map((p) => p.name).join(', ') });

  const change = (value: string) => setDraft(value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 5));

  return (
    <Sheet title={t('pointsOf', { name: player.name })} onClose={onClose}>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          if (draft && !invalid) onConfirm(points);
        }}
      >
        {/* inputMode none: the pad below replaces the phone keyboard, a computer keyboard still types. */}
        <input className={styles.value} inputMode="none" autoFocus aria-label={t('pointsOf', { name: player.name })}
          placeholder="0" value={draft} onChange={(e) => change(e.target.value)} />
        <div role="status" className={invalid ? styles.error : styles.preview}>{preview}</div>
        <NumberPad onKey={(key) => change(draft + key)} onErase={() => setDraft(draft.slice(0, -1))} />
        <Button type="submit" variant="primary" disabled={!draft || invalid}>{t('confirm')}</Button>
      </form>
    </Sheet>
  );
}
