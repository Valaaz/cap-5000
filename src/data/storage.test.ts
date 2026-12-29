import { describe, expect, it } from 'vitest';
import { game } from '../domain/test-helpers';
import { emptyStore, loadStore, saveStore } from './storage';

describe('storage', () => {
  it('round-trips a store', () => {
    const store = { ...emptyStore(), current: game(['A', 'B'], ['A', 800]) };
    expect(saveStore(localStorage, store)).toBe(true);
    expect(loadStore(localStorage)).toEqual({ store, corrupted: false });
  });

  it('starts empty when nothing was saved', () => {
    expect(loadStore(localStorage)).toEqual({ store: emptyStore(), corrupted: false });
  });

  it.each(['{oops', 'null', '{"version":2}'])('backs up an unreadable value %s', (raw) => {
    localStorage.setItem('cap5000', raw);
    expect(loadStore(localStorage)).toEqual({ store: emptyStore(), corrupted: true });
    expect(localStorage.getItem('cap5000.backup')).toBe(raw);
  });

  it('survives a backend that refuses to read or write', () => {
    const refusing = {
      getItem: () => { throw new Error('denied'); },
      setItem: () => { throw new Error('full'); },
    } as unknown as Storage;
    expect(loadStore(refusing).store).toEqual(emptyStore());
    expect(saveStore(refusing, emptyStore())).toBe(false);
  });
});
