import type { PlayerState } from '../../domain/types';
import styles from './Track.module.css';

type Props = { players: PlayerState[]; currentId: string; target: number };

/** Every player on a line from 0 to the target, the viewed one on top. */
export function Track({ players, currentId, target }: Props) {
  return (
    <div className={styles.track} aria-hidden="true">
      <div className={styles.line} />
      {players.map((p) => (
        <span key={p.id} className={`${styles.dot} ${p.id === currentId ? styles.current : ''}`}
          style={{ left: `${(p.total / target) * 100}%` }}>
          {p.name.charAt(0).toUpperCase()}
        </span>
      ))}
    </div>
  );
}
