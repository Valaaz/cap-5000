import { describe, expect, it } from 'vitest';
import { replay } from './replay';
import { rights, turnKey, type Seat, type Undone } from './rights';
import { game } from './test-helpers';
import type { Game } from './types';

/** Actions typed by the players themselves, not by the host. */
const own = (g: Game): Game => ({ ...g, actions: g.actions.map((a) => ({ ...a, author: a.playerId })) });
const seat = (playerId: string): Seat => ({ role: 'player', playerId });
const of = (g: Game, s: Seat, undone?: Undone) => rights(g, replay(g), s, undone);
const nothing = { record: false, reset: false, undo: false, correct: false, managePlayers: false };

describe('the host', () => {
  it('may do everything once something was played', () => {
    expect(of(game(['A', 'B'], ['A', 800]), { role: 'host' })).toEqual(
      { record: true, reset: true, undo: true, correct: true, managePlayers: true });
  });

  it('has nothing to undo at the start', () => {
    expect(of(game(['A', 'B']), { role: 'host' }).undo).toBe(false);
  });
});

describe('a player', () => {
  it('records and resets only during their turn', () => {
    expect(of(game(['A', 'B']), seat('A'))).toEqual({ ...nothing, record: true, reset: true });
    expect(of(game(['A', 'B']), seat('B'))).toEqual(nothing);
  });

  it('may undo while their action is the very last one', () => {
    const played = own(game(['A', 'B'], ['A', 800]));
    expect(of(played, seat('A')).undo).toBe(true);
    expect(of(played, seat('B')).undo).toBe(false);
    expect(of(own(game(['A', 'B', 'C'], ['A', 800], ['B', 900])), seat('A')).undo).toBe(false);
  });

  it('may not undo once the host did anything', () => {
    const g = own(game(['A', 'B'], ['A', 800], { add: 'C' }));
    g.actions[1].author = 'host';
    expect(of(g, seat('A')).undo).toBe(false);
  });

  it('may not undo what the host typed for them', () => {
    expect(of(game(['A', 'B'], ['A', 800]), seat('A')).undo).toBe(false);
  });

  it('may not undo once the game is won', () => {
    const won = own(game(['A', 'B'], ['A', 5000], ['B', 800]));
    expect(of(won, seat('B'))).toEqual(nothing);
  });

  it('may not do anything once removed', () => {
    const g = own(game(['A', 'B', 'C'], ['A', 800], { remove: 'A' }));
    expect(of(g, seat('A'))).toEqual(nothing);
  });

  it('gets one undo per turn', () => {
    const first = own(game(['A', 'B'], ['A', 800]));
    const undone = { A: turnKey(first, first.actions[0]) };
    expect(of(first, seat('A'), undone).undo).toBe(false);
    const nextTurn = own(game(['A', 'B'], ['A', 800], ['B', 900], ['A', 1000]));
    expect(of(nextTurn, seat('A'), undone).undo).toBe(true);
  });

  it('counts a reset as part of the turn being played', () => {
    const g = own(game(['A', 'B'], ['A', 800], ['B', 900], { reset: 'B' }));
    g.actions[2].author = 'A';
    expect(turnKey(g, g.actions[2])).toBe(2);
    expect(of(g, seat('A'), { A: 2 }).undo).toBe(false);
  });
});
