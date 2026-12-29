import type { Store } from './storage';

/** Forgets archived games untouched for longer than the retention period. */
export function purge(store: Store, now: number): Store {
  const limit = new Date(now);
  limit.setMonth(limit.getMonth() - store.prefs.retentionMonths);
  return { ...store, archive: store.archive.filter((g) => g.updatedAt >= limit.getTime()) };
}
