import { useCallback, useState } from 'react';
import { purge } from '../data/retention';
import { loadStore, saveStore, type Prefs, type Store } from '../data/storage';
import type { Game, Settings } from '../domain/types';

export const newId = () => crypto.randomUUID();

/** The archive with this game, once, if anything was played in it. */
const keep = (archive: Game[], game: Game | null | undefined) =>
  game?.actions.length ? [...archive.filter((g) => g.id !== game.id), game] : archive;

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
      update(({ room, ...s }) => ({
        ...s,
        archive: s.current ? [...s.archive, s.current] : keep(s.archive, room?.seen),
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

  /** One game at a time per phone: the local one is over once in a room. */
  const enterRoom = useCallback(
    (code: string, asHost: boolean) =>
      update((s) => ({
        ...s,
        archive: s.current ? [...s.archive, s.current] : keep(s.archive, s.room?.seen),
        current: null,
        room: { code },
        toQuit: s.toQuit?.filter((other) => other !== code),
        hosted: asHost ? [...(s.hosted ?? []), { code, createdAt: Date.now() }] : s.hosted,
      })),
    [update],
  );

  /** The game shown by the room. The one it replaces is over, and so is it when the room closes. */
  const seeGame = useCallback(
    (game: Game, over: boolean) =>
      update((s) => {
        const { room } = s;
        if (!room || (!over && room.seen?.id === game.id && room.seen.updatedAt === game.updatedAt
          && room.seen.actions.length === game.actions.length)) return s;
        let archive = room.seen && room.seen.id !== game.id ? keep(s.archive, room.seen) : s.archive;
        if (over) archive = keep(archive, game);
        return { ...s, archive, room: { code: room.code, seen: over ? undefined : game } };
      }),
    [update],
  );

  const leaveRoom = useCallback(
    () => update(({ room, ...s }) =>
      (room ? { ...s, archive: keep(s.archive, room.seen), toQuit: [...(s.toQuit ?? []), room.code] } : s)),
    [update],
  );

  const forgetHosted = useCallback(
    (code: string) => update((s) => ({ ...s, hosted: s.hosted?.filter((h) => h.code !== code) })),
    [update],
  );

  const quitDone = useCallback(
    (code: string) => update((s) => ({ ...s, toQuit: s.toQuit?.filter((other) => other !== code) })),
    [update],
  );

  const setPrefs = useCallback(
    (prefs: Partial<Prefs>) => update((s) => ({ ...s, prefs: { ...s.prefs, ...prefs } })),
    [update],
  );

  return { store, corrupted: loaded.corrupted, saveFailed, startGame, updateGame, setPrefs, enterRoom, seeGame, leaveRoom, forgetHosted, quitDone };
}
