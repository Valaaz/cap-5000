import { describe, expect, it } from 'vitest';
import { namesError, pointsError } from './validate';

describe('pointsError', () => {
  it('accepts multiples of 50, including 0', () => {
    expect([pointsError(0), pointsError(5000)]).toEqual([null, null]);
  });
  it('rejects 5020, negatives and non numbers', () => {
    expect([pointsError(5020), pointsError(-50), pointsError(NaN)]).toEqual([
      'notMultipleOf50', 'empty', 'empty',
    ]);
  });
});

describe('namesError', () => {
  it('accepts 2 to 20 distinct names', () => {
    expect(namesError(['Léa', 'Paul'])).toBeNull();
  });
  it('rejects a single player, 21 players, blanks and case duplicates', () => {
    expect(namesError(['Léa'])).toBe('tooFew');
    expect(namesError(Array.from({ length: 21 }, (_, i) => `J${i}`))).toBe('tooMany');
    expect(namesError(['Léa', '   '])).toBe('blank');
    expect(namesError([' léa ', 'Léa'])).toBe('duplicate');
  });
});
