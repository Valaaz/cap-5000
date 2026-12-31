import { useMemo } from 'react';
import { applyCorrection, undoLast } from '../domain/edit';
import { replay } from '../domain/replay';
import { rights, type Rights } from '../domain/rights';
import type { Action, Game, GameState, NewAction, PlayerId } from '../domain/types';
import { newId } from './useStore';

// ponytail: the author is always the host until the shared mode gives players an identity.
const AUTHOR = 'host';
// A second tap this soon after a score is a slip, wherever it lands.
const TAP_GUARD_MS = 500;

// An action dated in the future means the phone clock moved back: not a double tap.
export const justRecorded = (game: Game) => {
  const since = Date.now() - (game.actions.at(-1)?.at ?? 0);
  return since >= 0 && since < TAP_GUARD_MS;
};

/** What the game screens work with, on one phone or in a room. */
export type GameApi = {
  game: Game;
  state: GameState;
  rights: Rights;
  /** A write of this phone is waiting for its answer. */
  writing?: boolean;
  /** The player holding the phone, when it is not the host's. */
  /** The host of a shared game: whether this phone notes for this player now. Absent otherwise. */
  entersFor?: (playerId: string) => boolean;
  /** The player this phone belongs to, in a shared game. */
  self?: string;
  me?: PlayerId;
  addTurn: (playerId: PlayerId, points: number) => void;
  reset: (playerId: PlayerId) => void;
  addPlayer: (name: string) => void;
  removePlayer: (playerId: PlayerId) => void;
  correct: (change: (game: Game) => Game) => void;
  undo: () => void;
};

export function useGame(game: Game | null, updateGame: (change: (game: Game) => Game) => void): GameApi | null {
  const state = useMemo(() => (game ? replay(game) : null), [game]);
  if (!game || !state) return null;

  const append = (action: NewAction) =>
    updateGame((latest) =>
      justRecorded(latest)
        ? latest
        : {
            ...latest,
            actions: [...latest.actions, { ...action, id: newId(), at: Date.now(), author: AUTHOR } as Action],
            corrections: undefined,
          },
    );

  return {
    game,
    state,
    rights: rights(game, state, { role: 'host' }),
    addTurn: (playerId: PlayerId, points: number) => append({ type: 'turn', playerId, points }),
    reset: (playerId: PlayerId) => append({ type: 'reset', playerId }),
    addPlayer: (name: string) => append({ type: 'addPlayer', playerId: newId(), name: name.trim() }),
    removePlayer: (playerId: PlayerId) => append({ type: 'removePlayer', playerId }),
    correct: (change: (game: Game) => Game) => updateGame((latest) => applyCorrection(latest, change)),
    undo: () => updateGame((latest) => (justRecorded(latest) ? latest : undoLast(latest))),
  };
}
