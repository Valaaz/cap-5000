import type { Action, Game, PlayerId, TurnAction } from './types';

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
  if (index < 0) return game;
  return withActions(game, [...game.actions.slice(0, index), turn, ...game.actions.slice(index)]);
}
