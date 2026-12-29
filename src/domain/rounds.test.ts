import { describe, expect, it } from 'vitest';
import { replay } from './replay';
import { rounds } from './rounds';
import { game } from './test-helpers';

describe('rounds', () => {
  it('starts a new row as soon as a player plays again', () => {
    const rows = rounds(replay(game(['A', 'B'], ['A', 800], ['B', 900], ['A', 200])));
    expect(rows).toHaveLength(2);
    expect(rows[1].A).toMatchObject({ points: 200, total: 1000, reset: false });
    expect(rows[1].B).toBeUndefined();
  });

  it('marks the cell of a reset player, automatic or manual', () => {
    const auto = rounds(replay(game(['A', 'B'], ['B', 800], ['A', 800])));
    expect(auto[0].B).toMatchObject({ points: 800, total: 0, reset: true });
    const manual = rounds(replay(game(['A', 'B'], { reset: 'B' })));
    expect(manual[0].B).toMatchObject({ points: null, total: 0, reset: true });
  });
});
