import type { GameState, PlayerId } from './types';

/** `points` is null when the cell only records a manual or received reset. */
export type Cell = {
  points: number | null;
  total: number;
  reset: boolean;
  /** The turn and the manual reset behind this cell, when a correction can reach them. */
  turnId?: string;
  resetIds?: string[];
  /** Set when another player's turn reset this one: the turn to correct. */
  causeId?: string;
};
export type Round = Record<PlayerId, Cell>;

/** Lays the turns out as a score sheet: a new row as soon as a player plays again. */
export function rounds(state: GameState): Round[] {
  const rows: Round[] = [];
  let row: Round = {};
  const newRow = () => rows.push((row = {}));
  const markReset = (id: PlayerId, by: Partial<Cell>) => {
    row[id] = { ...row[id], ...by, points: row[id]?.points ?? null, total: 0, reset: true };
  };

  for (const { action, total, refused, resets, ignored } of state.log) {
    if (ignored || (action.type !== 'turn' && action.type !== 'reset')) continue;
    if (!rows.length) newRow();
    if (action.type === 'reset') {
      markReset(action.playerId, { resetIds: [...(row[action.playerId]?.resetIds ?? []), action.id] });
      continue;
    }
    if (row[action.playerId]?.points != null) newRow();
    row[action.playerId] = {
      ...row[action.playerId],
      points: refused ? 0 : action.points,
      total,
      reset: !!row[action.playerId]?.reset,
      turnId: action.id,
    };
    resets.forEach((id) => markReset(id, { causeId: action.id }));
  }
  return rows;
}

/** Number of the row the next score goes into; the last one once the game is won. */
export function currentRound(state: GameState): number {
  const table = rounds(state);
  const full = !state.winnerId && table.at(-1)?.[state.currentPlayerId]?.points != null;
  return Math.max(1, table.length + (full ? 1 : 0));
}
