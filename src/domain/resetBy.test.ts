import { describe, expect, it } from 'vitest';
import { replay } from './replay';
import { resetBy } from './resetBy';
import { game } from './test-helpers';

const by = (...specs: Parameters<typeof game>[1][]) => resetBy(replay(game(['A', 'B', 'C'], ...specs)), 'A');

describe('resetBy', () => {
  it('names who landed on your score', () => {
    expect(by(['A', 800], ['B', 800])).toBe('B');
  });

  it('names whose turn it was for a manual reset', () => {
    expect(by(['A', 800], ['B', 900], { reset: 'A' })).toBe('C');
  });

  it('forgets once you have played again', () => {
    expect(by(['A', 800], ['B', 800], ['C', 0], ['A', 0])).toBeNull();
  });

  it('says nothing to someone who had nothing, or reset themself', () => {
    expect(by(['A', 0], ['B', 0], ['C', 0])).toBeNull();
    expect(by(['A', 800], ['B', 0], ['C', 0], { reset: 'A' })).toBeNull();
  });
});
