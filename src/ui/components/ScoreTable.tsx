import { rounds, type Cell } from '../../domain/rounds';
import type { GameState } from '../../domain/types';
import { t } from '../../i18n';
import type { Target } from '../sheets/CorrectionSheet';
import styles from './ScoreTable.module.css';

function ScoreCell({ cell, label, onPick }: { cell?: Cell; label: string; onPick?: () => void }) {
  if (!cell) return <td />;
  const content = (
    <>
      <div className={styles.total}>{cell.total}</div>
      {cell.points !== null && <div className={styles.points}>{cell.points ? `+${cell.points}` : '0'}</div>}
      {cell.reset && <div className={styles.reset}>{t('wasReset')}</div>}
    </>
  );
  // A reset received from someone else is corrected on the turn that caused it.
  if (!onPick || (!cell.turnId && !cell.resetId)) return <td>{content}</td>;
  return (
    <td>
      <button type="button" className={styles.cell} aria-label={label} onClick={onPick}>{content}</button>
    </td>
  );
}

/** The score sheet, turn by turn. Cells can be tapped only when `onPick` is given. */
export function ScoreTable({ state, onPick }: { state: GameState; onPick?: (target: Target) => void }) {
  const players = state.order.map((id) => state.players[id]);
  return (
    <table className={styles.table}>
      <thead>
        <tr>
          <th scope="col">{t('turnColumn')}</th>
          {players.map((p) => <th key={p.id} scope="col">{p.name}</th>)}
        </tr>
      </thead>
      <tbody>
        {rounds(state).map((round, i) => (
          <tr key={i}>
            <th scope="row">{i + 1}</th>
            {players.map((p) => (
              <ScoreCell key={p.id} cell={round[p.id]} label={t('correctCell', { turn: i + 1, name: p.name })}
                onPick={onPick && (() => onPick({ cell: round[p.id], playerId: p.id, turn: i + 1 }))} />
            ))}
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">=</th>
          {players.map((p) => <td key={p.id}>{p.total}</td>)}
        </tr>
      </tfoot>
    </table>
  );
}
