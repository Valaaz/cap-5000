import { describe, expect, it } from 'vitest';
import { diff, editTurn, insertTurn } from './edit';
import { replay } from './replay';
import { game } from './test-helpers';
import type { Game } from './types';

const changes = (before: Game, after: Game) => diff(replay(before), replay(after));

describe('diff', () => {
  it('reports totals and a reset that no longer happens', () => {
    const before = game(['A', 'B'], ['B', 800], ['A', 800]);
    const c = changes(before, editTurn(before, 'a1', { points: 900 }));
    expect(c.totals).toEqual([
      { playerId: 'A', before: 800, after: 900 },
      { playerId: 'B', before: 0, after: 800 },
    ]);
    expect(c.lostResets).toEqual([{ playerId: 'B', turn: 1 }]);
    expect(c.newResets).toEqual([]);
  });

  it('reports a new reset and a turn that becomes lost', () => {
    const before = game(['A', 'B'], ['B', 800], ['A', 900]);
    expect(changes(before, editTurn(before, 'a1', { points: 800 })).newResets).toEqual([{ playerId: 'B', turn: 1 }]);
    expect(changes(before, editTurn(before, 'a1', { points: 500 })).newLost).toEqual([{ playerId: 'A', turn: 1 }]);
  });

  it('reports the winner and the turns that stop counting', () => {
    const before = game(['A', 'B'], ['A', 800], ['B', 900], ['A', 200]);
    const c = changes(before, editTurn(before, 'a0', { points: 5000 }));
    expect(c.zombie).toBeUndefined();
    expect(c.winner).toBe('A');
    expect(c.ignored).toBe(1);
  });

  it('reports a zombie round that starts', () => {
    const before = game(['A', 'B'], ['A', 800]);
    expect(changes(before, editTurn(before, 'a0', { points: 5000 })).zombie).toEqual({ holderId: 'A', pending: ['B'] });
  });

  it('does not insert the same turn twice', () => {
    const turn = { id: 'x', at: 0, author: 'host', type: 'turn' as const, playerId: 'B', points: 800 };
    const once = insertTurn(game(['A', 'B'], ['A', 800]), 'a0', turn);
    expect(insertTurn(once, 'a0', turn).actions).toHaveLength(2);
  });
});
