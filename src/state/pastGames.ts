import type { Store } from '../data/storage';
import { replay } from '../domain/replay';

/** Games that are over or were replaced, latest first. One where nothing was played is not history. */
export function pastGames({ current, archive }: Store) {
  const finished = current && replay(current).winnerId ? [current] : [];
  return [...archive, ...finished].filter((g) => g.actions.length).reverse();
}
