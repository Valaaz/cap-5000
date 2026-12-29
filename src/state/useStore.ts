import { useCallback, useState } from 'react';
import { purge } from '../data/retention';
import { loadStore, saveStore, type Prefs, type Store } from '../data/storage';
import type { Game, Settings } from '../domain/types';

export const newId = () => crypto.randomUUID();

/** Reading `window.localStorage` itself throws when the browser blocks site data. */
function backend(): Storage {
  try {
    return window.localStorage;
  } catch {
    const refuse = () => {
      throw new Error('storage blocked');
    };
    return { getItem: refuse, setItem: refuse } as unknown as Storage;
  }
}

export function useStore() {
  const [loaded] = useState(() => {
    const result = loadStore(backend());
    return { ...result, store: purge(result.store, Date.now()) };
  });
  const [store, setStore] = useState<Store>(loaded.store);
  const [saveFailed, setSaveFailed] = useState(!!loaded.blocked);

  /** Every change goes through here, so what is on screen is what is saved. */
  const update = useCallback((change: (previous: Store) => Store) => {
    setStore((previous) => {
      const next = change(previous);
      if (next !== previous) setSaveFailed(loaded.blocked || !saveStore(backend(), next));
      return next;
    });
  }, [loaded]);

  const updateGame = useCallback(
    (change: (game: Game) => Game) =>
      update((s) => {
        if (!s.current) return s;
        const game = change(s.current);
        return game === s.current ? s : { ...s, current: { ...game, updatedAt: Date.now() } };
      }),
    [update],
  );

  /** A game already in progress moves to the archive. */
  const startGame = useCallback(
    (names: string[], settings: Settings) =>
      update((s) => ({
        ...s,
        archive: s.current ? [...s.archive, s.current] : s.archive,
        current: {
          id: newId(),
          createdAt: Date.now(),
          updatedAt: Date.now(),
          settings,
          players: names.map((name) => ({ id: newId(), name: name.trim() })),
          actions: [],
        },
      })),
    [update],
  );

  const setPrefs = useCallback(
    (prefs: Partial<Prefs>) => update((s) => ({ ...s, prefs: { ...s.prefs, ...prefs } })),
    [update],
  );

  return { store, corrupted: loaded.corrupted, saveFailed, startGame, updateGame, setPrefs };
}
