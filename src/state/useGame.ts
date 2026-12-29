import { useMemo } from 'react';
import { undoLast } from '../domain/edit';
import { replay } from '../domain/replay';
import type { Action, Game, PlayerId } from '../domain/types';
import { newId } from './useStore';

// ponytail: the author is always the host until the shared mode gives players an identity.
const AUTHOR = 'host';

export type GameApi = NonNullable<ReturnType<typeof useGame>>;

export function useGame(game: Game | null, updateGame: (change: (game: Game) => Game) => void) {
  const state = useMemo(() => (game ? replay(game) : null), [game]);
  if (!game || !state) return null;

  type NewAction = Action extends infer A ? (A extends Action ? Omit<A, 'id' | 'at' | 'author'> : never) : never;

  /**
   * Appends an action, unless the game moved on since this screen was drawn:
   * the second half of a double tap is dropped.
   */
  const append = (action: NewAction) => {
    const seen = game.actions.length;
    updateGame((latest) =>
      latest.actions.length === seen
        ? { ...latest, actions: [...latest.actions, { ...action, id: newId(), at: Date.now(), author: AUTHOR } as Action] }
        : latest,
    );
  };

  return {
    game,
    state,
    addTurn: (playerId: PlayerId, points: number) => append({ type: 'turn', playerId, points }),
    reset: (playerId: PlayerId) => append({ type: 'reset', playerId }),
    addPlayer: (name: string) => append({ type: 'addPlayer', playerId: newId(), name: name.trim() }),
    removePlayer: (playerId: PlayerId) => append({ type: 'removePlayer', playerId }),
    undo: () => updateGame(undoLast),
  };
}
