import type { GameState } from '../../domain/types';
import { t } from '../../i18n';
import styles from './ZombieBanner.module.css';

export function ZombieBanner({ state, target }: { state: GameState; target: number }) {
  if (!state.zombie || state.winnerId) return null;
  const { holderId, pending } = state.zombie;
  return (
    <p className={styles.zombie}>
      <strong>{t('zombie')}</strong>{' '}
      {t('zombieDetail', {
        name: state.players[holderId].name,
        target,
        count: pending.length === 1 ? t('onePlayer') : t('manyPlayers', { n: pending.length }),
      })}
    </p>
  );
}
