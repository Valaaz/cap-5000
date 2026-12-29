import { describe, expect, it } from 'vitest';
import { insights } from './insights';
import { replay } from './replay';
import { game } from './test-helpers';

const g = game(['Léa', 'Paul', 'Marie', 'Tom'], ['Léa', 2350], ['Paul', 2850], ['Marie', 1900]);
const of = (id: string) => insights(replay(g), g.settings, id);

describe('insights', () => {
  it('counts what is left to the target', () => {
    expect(of('Léa').remaining).toBe(2650);
  });
  it('lists players ahead, closest first', () => {
    expect(of('Léa').ahead).toEqual([{ playerId: 'Paul', gap: 500 }]);
  });
  it('lists players behind, closest first, including those at 0', () => {
    expect(of('Léa').behind).toEqual([{ playerId: 'Marie', gap: 450 }, { playerId: 'Tom', gap: 2350 }]);
  });
  it('has no threat for a player at 0, and ignores removed players', () => {
    expect(of('Tom').behind).toEqual([]);
    const without = game(['A', 'B'], ['B', 900], { remove: 'B' });
    expect(insights(replay(without), without.settings, 'A').ahead).toEqual([]);
  });
});
