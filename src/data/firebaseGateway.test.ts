import { afterEach, expect, it, vi } from 'vitest';
import { newRoom, toStored } from './room';

const listens = vi.hoisted(() => [] as { next: (s: unknown) => void; error: (e: unknown) => void }[]);
vi.mock('firebase/app', () => ({ getApps: () => [], initializeApp: () => ({}) }));
vi.mock('firebase/auth', () => ({ getAuth: () => ({}), connectAuthEmulator: () => {}, signInAnonymously: () => {} }));
vi.mock('firebase/firestore', () => ({
  initializeFirestore: () => ({}), getFirestore: () => ({}), doc: () => ({}),
  connectFirestoreEmulator: () => {}, deleteDoc: () => {}, runTransaction: () => {},
  onSnapshot: (_ref: unknown, _options: unknown, next: (s: unknown) => void, error: (e: unknown) => void) => {
    listens.push({ next, error });
    return () => {};
  },
}));

afterEach(() => vi.useRealTimers());

it('listens again after an error, and says why meanwhile', async () => {
  vi.useFakeTimers();
  const { firebaseGateway } = await import('./firebaseGateway');
  const room = newRoom('host', 'Tom', { target: 5000, opening: 750 });
  const seen: unknown[] = [];
  const errors: unknown[] = [];
  const stop = firebaseGateway({}).watch('K7QM', (r) => seen.push(r), (e) => errors.push(e));
  listens[0].error({ code: 'resource-exhausted' });
  expect(errors).toEqual([{ code: 'resource-exhausted' }]);
  await vi.advanceTimersByTimeAsync(2_000);
  expect(listens).toHaveLength(2);
  listens[1].next({ metadata: { fromCache: false }, exists: () => true, data: () => toStored(room) });
  expect(seen.at(-1)).toMatchObject({ hostId: 'host' });
  stop();
  listens[1].error({ code: 'unavailable' });
  await vi.advanceTimersByTimeAsync(60_000);
  expect(listens).toHaveLength(2);
});
