import type { GameState, PlayerId } from './types';

/** `points` is null when the cell only records a manual or received reset. */
export type Cell = { points: number | null; total: number; reset: boolean };
export type Round = Record<PlayerId, Cell>;

/** Lays the turns out as a score sheet: a new row as soon as a player plays again. */
export function rounds(state: GameState): Round[] {
  const rows: Round[] = [];
  let row: Round = {};
  const newRow = () => rows.push((row = {}));
  const markReset = (id: PlayerId) => {
    row[id] = { points: row[id]?.points ?? null, total: 0, reset: true };
  };

  for (const { action, total, refused, resets, ignored } of state.log) {
    if (ignored || (action.type !== 'turn' && action.type !== 'reset')) continue;
    if (!rows.length) newRow();
    if (action.type === 'reset') {
      markReset(action.playerId);
      continue;
    }
    if (row[action.playerId]?.points != null) newRow();
    row[action.playerId] = { points: refused ? 0 : action.points, total, reset: !!row[action.playerId]?.reset };
    resets.forEach(markReset);
  }
  return rows;
}
