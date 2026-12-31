import type { Game } from '../domain/types';

export type ThemePref = 'light' | 'dark' | 'system';
export type Prefs = { theme: ThemePref; retentionMonths: number; installHelpSeen?: boolean };
export type Store = {
  version: 1;
  current: Game | null;
  archive: Game[];
  prefs: Prefs;
  /** The shared game this phone is in, and the last game seen there. */
  room?: { code: string; seen?: Game };
  /** The rooms this phone created, to delete the old ones. */
  hosted?: { code: string; createdAt: number }[];
  /** Rooms left on this phone that the server does not know about yet. */
  toQuit?: string[];
};

const KEY = 'cap5000';
const BACKUP_KEY = `${KEY}.backup`;

export const emptyStore = (): Store => ({
  version: 1,
  current: null,
  archive: [],
  prefs: { theme: 'system', retentionMonths: 6 },
});

const isObject = (value: unknown) => typeof value === 'object' && value !== null;

const isGame = (game: Game | null) =>
  game === null ||
  (isObject(game) && Array.isArray(game.players) && Array.isArray(game.actions) && isObject(game.settings));

const isStore = (value: unknown): value is Store => {
  const store = value as Store | null;
  return store?.version === 1 && Array.isArray(store.archive) && isObject(store.prefs) && isGame(store.current);
};

/**
 * `corrupted`: something unreadable was there, now copied aside.
 * `blocked`: storage cannot be used safely, so nothing must be written.
 */
export function loadStore(backend: Storage): { store: Store; corrupted: boolean; blocked?: true } {
  const blocked = { store: emptyStore(), corrupted: false, blocked: true as const };
  let raw: string | null;
  try {
    raw = backend.getItem(KEY);
  } catch {
    return blocked;
  }
  if (raw === null) return { store: emptyStore(), corrupted: false };
  try {
    const value: unknown = JSON.parse(raw);
    if (isStore(value)) return { store: value, corrupted: false };
  } catch {
    // falls through to the backup below
  }
  try {
    const key = backend.getItem(BACKUP_KEY) === null ? BACKUP_KEY : `${BACKUP_KEY}.${Date.now()}`;
    backend.setItem(key, raw);
  } catch {
    return blocked; // no copy: the original is the only one left
  }
  return { store: emptyStore(), corrupted: true };
}

/** Returns false when the browser refused to write (full or denied). */
export function saveStore(backend: Storage, store: Store): boolean {
  try {
    backend.setItem(KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}
