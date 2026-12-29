import { rounds } from './rounds';
import type { Action, Game, GameState, PlayerId, TurnAction } from './types';

const withActions = (game: Game, actions: Action[]): Game => ({ ...game, actions });

export const undoLast = (game: Game) => withActions(game, game.actions.slice(0, -1));

export const deleteAction = (game: Game, actionId: string) =>
  withActions(game, game.actions.filter((a) => a.id !== actionId));

export const editTurn = (game: Game, actionId: string, patch: { points?: number; playerId?: PlayerId }) =>
  withActions(
    game,
    game.actions.map((a) => (a.id === actionId && a.type === 'turn' ? { ...a, ...patch } : a)),
  );

export function insertTurn(game: Game, beforeActionId: string, turn: TurnAction): Game {
  const index = game.actions.findIndex((a) => a.id === beforeActionId);
  if (index < 0 || game.actions.some((a) => a.id === turn.id)) return game;
  return withActions(game, [...game.actions.slice(0, index), turn, ...game.actions.slice(index)]);
}

export type Moment = { playerId: PlayerId; turn: number };

/** What a correction would change. `zombie` and `winner` are undefined when they stay the same. */
export type Changes = {
  totals: { playerId: PlayerId; before: number; after: number }[];
  lostResets: Moment[];
  newResets: Moment[];
  newLost: Moment[];
  zombie?: PlayerId | null;
  winner?: PlayerId | null;
  ignored: number;
};

/** Automatic resets and lost turns, keyed by the action behind them so both states compare. */
function events(state: GameState) {
  const rows = rounds(state);
  const resets = new Map<string, Moment>();
  const lost = new Map<string, Moment>();
  for (const { action, refused, resets: victims, ignored } of state.log) {
    if (ignored || action.type !== 'turn') continue;
    const turn = rows.findIndex((row) => row[action.playerId]?.turnId === action.id) + 1;
    for (const playerId of victims) resets.set(`${action.id}:${playerId}`, { playerId, turn });
    if (refused) lost.set(action.id, { playerId: action.playerId, turn });
  }
  return { resets, lost };
}

const missingFrom = (from: Map<string, Moment>, other: Map<string, Moment>) =>
  [...from].filter(([key]) => !other.has(key)).map(([, moment]) => moment);

export function diff(before: GameState, after: GameState): Changes {
  const was = events(before);
  const is = events(after);
  const ignored = (s: GameState) => s.log.filter((e) => e.ignored).length;
  const zombie = after.zombie?.holderId ?? null;

  return {
    totals: after.order
      .map((playerId) => ({
        playerId,
        before: before.players[playerId]?.total ?? 0,
        after: after.players[playerId].total,
      }))
      .filter((t) => t.before !== t.after),
    lostResets: missingFrom(was.resets, is.resets),
    newResets: missingFrom(is.resets, was.resets),
    newLost: missingFrom(is.lost, was.lost),
    zombie: zombie === (before.zombie?.holderId ?? null) || after.winnerId ? undefined : zombie,
    winner: after.winnerId === before.winnerId ? undefined : after.winnerId,
    ignored: Math.max(0, ignored(after) - ignored(before)),
  };
}
