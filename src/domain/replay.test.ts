import { describe, expect, it } from 'vitest';
import { replay } from './replay';
import { game } from './test-helpers';

const total = (s: ReturnType<typeof replay>, id: string) => s.players[id].total;

describe('turns', () => {
  it('refuses a first turn below opening', () => {
    const s = replay(game(['A', 'B'], ['A', 700]));
    expect(total(s, 'A')).toBe(0);
    expect(s.log[0].refused).toBe('belowOpening');
  });

  it('opens at 750, then accepts 200', () => {
    expect(total(replay(game(['A', 'B'], ['A', 750], ['A', 200])), 'A')).toBe(950);
  });

  it('keeps a reset player opened', () => {
    expect(total(replay(game(['A', 'B'], ['A', 800], { reset: 'A' }, ['A', 200])), 'A')).toBe(200);
  });

  it('loses a turn that exceeds the target', () => {
    const s = replay(game(['A', 'B'], ['A', 4800], ['A', 250]));
    expect(total(s, 'A')).toBe(4800);
    expect(s.log[1].refused).toBe('overTarget');
  });

  it('resets every player matching a noted total', () => {
    const s = replay(game(['A', 'B'], ['B', 800], ['A', 800]));
    expect(total(s, 'B')).toBe(0);
    expect(s.log[1].resets).toEqual(['B']);
  });

  it('never resets on a total of 0', () => {
    expect(replay(game(['A', 'B'], ['A', 0])).log[0].resets).toEqual([]);
  });

  it('manual reset sets the player to 0', () => {
    expect(total(replay(game(['A', 'B'], ['A', 800], { reset: 'A' })), 'A')).toBe(0);
  });

  it('moves the turn after the scorer, including out of order and on 0', () => {
    expect(replay(game(['A', 'B', 'C'])).currentPlayerId).toBe('A');
    expect(replay(game(['A', 'B', 'C'], ['A', 0])).currentPlayerId).toBe('B');
    expect(replay(game(['A', 'B', 'C'], ['C', 800])).currentPlayerId).toBe('A');
  });
});
