import { describe, expect, it } from 'vitest';
import { deleteAction, editTurn, insertTurn, undoLast } from './edit';
import { replay } from './replay';
import { game } from './test-helpers';

describe('corrections', () => {
  it('undoLast reopens a finished game', () => {
    const done = game(['A', 'B'], ['A', 5000], ['B', 0]);
    expect(replay(done).winnerId).toBe('A');
    expect(replay(undoLast(done)).winnerId).toBeNull();
  });

  it('editing an old turn recomputes later resets', () => {
    const before = game(['A', 'B'], ['B', 800], ['A', 750]);
    expect(replay(before).players.B.total).toBe(800);
    expect(replay(editTurn(before, 'a1', { points: 800 })).players.B.total).toBe(0);
  });

  it('can give a turn to another player', () => {
    const s = replay(editTurn(game(['A', 'B'], ['A', 800]), 'a0', { playerId: 'B' }));
    expect([s.players.A.total, s.players.B.total]).toEqual([0, 800]);
  });

  it('deletes an action', () => {
    expect(deleteAction(game(['A', 'B'], ['A', 800], ['B', 900]), 'a0').actions.map((a) => a.id)).toEqual(['a1']);
  });

  it('insertTurn places the turn before the given action', () => {
    const g = insertTurn(game(['A', 'B'], ['A', 800]), 'a0', {
      id: 'x', at: 9, author: 'host', type: 'turn', playerId: 'B', points: 800,
    });
    expect(g.actions.map((a) => a.id)).toEqual(['x', 'a0']);
    expect(replay(g).players.B.total).toBe(0);
  });
});
