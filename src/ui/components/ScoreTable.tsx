import { useRef, type CSSProperties } from 'react';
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
  if (!onPick || (!cell.turnId && !cell.resetIds && !cell.causeId)) return <td>{content}</td>;
  return (
    <td>
      <button type="button" className={styles.cell} aria-label={label} onClick={onPick}>{content}</button>
    </td>
  );
}

/** The score sheet, turn by turn. Cells can be tapped only when `onPick` is given. */
export function ScoreTable({ state, onPick }: { state: GameState; onPick?: (target: Target) => void }) {
  const players = state.order.map((id) => state.players[id]);
  const table = rounds(state);

  /** A reset received without playing is corrected on the turn that caused it. */
  const targetOf = (turn: number, playerId: string): Target => {
    const round = table[turn - 1];
    const cell = round[playerId];
    if (cell.turnId || cell.resetIds) return { cell, playerId, turn };
    const [actor, caused] = Object.entries(round).find(([, c]) => c.turnId === cell.causeId)!;
    return { cell: caused, playerId: actor, turn };
  };

  // Names and totals must follow the page, and a box that scrolls sideways cannot stick to it:
  // they are copies in their own strips, moved along with the scores.
  const headStrip = useRef<HTMLDivElement>(null);
  const footStrip = useRef<HTMLDivElement>(null);
  const names = (
    <tr>
      <th scope="col">{t('turnColumn')}</th>
      {players.map((p) => <th key={p.id} scope="col">{p.name}</th>)}
    </tr>
  );
  const totals = (
    <tr>
      <th scope="row">=</th>
      {players.map((p) => <td key={p.id}>{p.total}</td>)}
    </tr>
  );

  return (
    <div className={styles.sheet} style={{ '--players': players.length } as CSSProperties}>
      <div ref={headStrip} data-strip className={styles.head} aria-hidden="true">
        <table className={styles.table}><thead>{names}</thead></table>
      </div>
      <div className={styles.body} role="region" aria-label={t('tableLabel')} tabIndex={0}
        onScroll={(e) => {
          for (const strip of [headStrip, footStrip]) strip.current!.scrollLeft = e.currentTarget.scrollLeft;
        }}>
        <table className={styles.table}>
          <thead className={styles.unseen}>{names}</thead>
          <tbody>
            {table.map((round, i) => (
              <tr key={i}>
                <th scope="row">{i + 1}</th>
                {players.map((p) => (
                  <ScoreCell key={p.id} cell={round[p.id]} label={t('correctCell', { turn: i + 1, name: p.name })}
                    onPick={onPick && (() => onPick(targetOf(i + 1, p.id)))} />
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot className={styles.unseen}>{totals}</tfoot>
        </table>
      </div>
      <div ref={footStrip} data-strip className={styles.foot} aria-hidden="true">
        <table className={styles.table}><tfoot>{totals}</tfoot></table>
      </div>
    </div>
  );
}
