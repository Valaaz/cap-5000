import type { Action, Game, GameState, PlayerId } from './types';

/** Who is holding the phone. */
export type Seat = { role: 'host' } | { role: 'player'; playerId: PlayerId };
/** The turn each player already took back. */
export type Undone = Record<PlayerId, number>;
export type Rights = { record: boolean; reset: boolean; undo: boolean; correct: boolean; managePlayers: boolean };

/** Which turn of its author an action belongs to, to allow one undo per turn. */
export function turnKey(game: Game, action: Action): number {
  const upTo = game.actions.slice(0, game.actions.indexOf(action) + 1);
  const played = upTo.filter((a) => a.type === 'turn' && a.playerId === action.author).length;
  // A reset happens before the score of its turn is noted.
  return action.type === 'turn' ? played : played + 1;
}

export function rights(game: Game, state: GameState, seat: Seat, undone: Undone = {}): Rights {
  if (seat.role === 'host') {
    const undo = !!game.actions.length || !!game.corrections?.length;
    return { record: true, reset: true, undo, correct: true, managePlayers: true };
  }
  const { playerId } = seat;
  const player = state.players[playerId];
  const playing = !!player && !player.removed && !state.winnerId;
  const myTurn = playing && state.currentPlayerId === playerId;
  const last = game.actions.at(-1);
  // Once the host has corrected something, only the host goes back.
  const undo = playing && !game.corrections?.length && !!last && last.author === playerId
    && (last.type === 'turn' || last.type === 'reset') && undone[playerId] !== turnKey(game, last);
  return { record: myTurn, reset: myTurn, undo, correct: false, managePlayers: false };
}
