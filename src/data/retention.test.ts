import { describe, expect, it } from 'vitest';
import { game } from '../domain/test-helpers';
import { purge } from './retention';
import { emptyStore } from './storage';

const at = (iso: string) => new Date(iso).getTime();

describe('purge', () => {
  it('drops archived games older than the retention, never the current one', () => {
    const old = { ...game(['A', 'B']), id: 'old', updatedAt: at('2026-01-01') };
    const recent = { ...game(['A', 'B']), id: 'recent', updatedAt: at('2026-12-01') };
    const store = purge({ ...emptyStore(), current: old, archive: [old, recent] }, at('2026-12-29'));
    expect(store.archive.map((g) => g.id)).toEqual(['recent']);
    expect(store.current?.id).toBe('old');
  });
});
