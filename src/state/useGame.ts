import { useMemo } from 'react';
import { applyCorrection, undoLast } from '../domain/edit';
import { replay } from '../domain/replay';
import type { Action, Game, PlayerId } from '../domain/types';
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

export type GameApi = NonNullable<ReturnType<typeof useGame>>;

export function useGame(game: Game | null, updateGame: (change: (game: Game) => Game) => void) {
  const state = useMemo(() => (game ? replay(game) : null), [game]);
  if (!game || !state) return null;

  type NewAction = Action extends infer A ? (A extends Action ? Omit<A, 'id' | 'at' | 'author'> : never) : never;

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
    addTurn: (playerId: PlayerId, points: number) => append({ type: 'turn', playerId, points }),
    reset: (playerId: PlayerId) => append({ type: 'reset', playerId }),
    addPlayer: (name: string) => append({ type: 'addPlayer', playerId: newId(), name: name.trim() }),
    removePlayer: (playerId: PlayerId) => append({ type: 'removePlayer', playerId }),
    correct: (change: (game: Game) => Game) => updateGame((latest) => applyCorrection(latest, change)),
    undo: () => updateGame((latest) => (justRecorded(latest) ? latest : undoLast(latest))),
  };
}
