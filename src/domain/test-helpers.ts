import type { Action, Game } from './types';

type Spec =
  | [name: string, points: number]
  | { reset: string }
  | { add: string }
  | { remove: string };

/** Builds a game whose player ids are their names. ['A', 800] is a turn. */
export function game(names: string[], ...specs: Spec[]): Game {
  const actions = specs.map((spec, i): Action => {
    const meta = { id: `a${i}`, at: i, author: 'host' };
    if (Array.isArray(spec)) return { ...meta, type: 'turn', playerId: spec[0], points: spec[1] };
    if ('reset' in spec) return { ...meta, type: 'reset', playerId: spec.reset };
    if ('add' in spec) return { ...meta, type: 'addPlayer', playerId: spec.add, name: spec.add };
    return { ...meta, type: 'removePlayer', playerId: spec.remove };
  });
  return {
    id: 'g',
    createdAt: 0,
    updatedAt: 0,
    settings: { target: 5000, opening: 750 },
    players: names.map((name) => ({ id: name, name })),
    actions,
  };
}
