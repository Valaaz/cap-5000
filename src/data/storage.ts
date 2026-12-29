import type { Game } from '../domain/types';

export type ThemePref = 'light' | 'dark' | 'system';
export type Prefs = { theme: ThemePref; retentionMonths: number; installHelpSeen?: boolean };
export type Store = { version: 1; current: Game | null; archive: Game[]; prefs: Prefs };

const KEY = 'cap5000';
const BACKUP_KEY = `${KEY}.backup`;

export const emptyStore = (): Store => ({
  version: 1,
  current: null,
  archive: [],
  prefs: { theme: 'system', retentionMonths: 6 },
});

const isStore = (value: unknown): value is Store => {
  const store = value as Store | null;
  return store?.version === 1 && Array.isArray(store.archive) && typeof store.prefs === 'object';
};

/** `corrupted` means something was there but unreadable; it has been copied aside first. */
export function loadStore(backend: Storage): { store: Store; corrupted: boolean } {
  let raw: string | null = null;
  try {
    raw = backend.getItem(KEY);
    if (raw === null) return { store: emptyStore(), corrupted: false };
    const value: unknown = JSON.parse(raw);
    if (isStore(value)) return { store: value, corrupted: false };
  } catch {
    // falls through to the backup below
  }
  try {
    if (raw !== null) backend.setItem(BACKUP_KEY, raw);
  } catch {
    // storage is full or denied: nothing more we can do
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
