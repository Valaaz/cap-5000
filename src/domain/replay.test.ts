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

describe('zombie round', () => {
  const abc = ['A', 'B', 'C'];

  it('starts when a player reaches the target', () => {
    const s = replay(game(abc, ['A', 5000]));
    expect(s.zombie).toEqual({ holderId: 'A', pending: ['B', 'C'] });
    expect(s.winnerId).toBeNull();
  });

  it('lets the holder win once everyone else played', () => {
    expect(replay(game(abc, ['A', 5000], ['B', 0], ['C', 300])).winnerId).toBe('A');
  });

  it('resets the holder when a second player reaches the target, and the holder plays again', () => {
    const s = replay(game(abc, ['A', 5000], ['B', 5000]));
    expect(total(s, 'A')).toBe(0);
    expect(s.zombie).toEqual({ holderId: 'B', pending: ['A', 'C'] });
  });

  it('is cancelled when the holder is manually reset', () => {
    expect(replay(game(abc, ['A', 5000], { reset: 'A' })).zombie).toBeNull();
  });

  it('is cancelled when the holder is removed', () => {
    expect(replay(game(abc, ['A', 5000], { remove: 'A' })).zombie).toBeNull();
  });

  it('waits for a player added during the round', () => {
    const s = replay(game(['A', 'B'], ['A', 5000], { add: 'C' }, ['B', 0]));
    expect(s.winnerId).toBeNull();
    expect(s.zombie?.pending).toEqual(['C']);
  });

  it('ends when the last pending player is removed', () => {
    expect(replay(game(abc, ['A', 5000], ['B', 0], { remove: 'C' })).winnerId).toBe('A');
  });

  it('ignores actions after a winner', () => {
    const s = replay(game(['A', 'B'], ['A', 5000], ['B', 0], ['B', 800]));
    expect(total(s, 'B')).toBe(0);
    expect(s.log[2].ignored).toBe(true);
  });
});

describe('roster changes', () => {
  it('skips a removed player and keeps the resets they caused', () => {
    const s = replay(game(['A', 'B', 'C'], ['C', 800], ['B', 800], { remove: 'B' }, ['A', 0]));
    expect(total(s, 'C')).toBe(0);
    expect(s.currentPlayerId).toBe('C');
  });
});

describe('turn order during a zombie round', () => {
  it('never hands the turn back to the holder while someone still has to play', () => {
    const s = replay(game(['A', 'B', 'C'], ['B', 5000], { add: 'D' }, ['C', 0], ['A', 0]));
    expect(s.currentPlayerId).toBe('D');
  });
});
