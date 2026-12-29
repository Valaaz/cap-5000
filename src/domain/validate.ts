export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 20;
export const STEP = 50;

export function pointsError(value: number): 'empty' | 'notMultipleOf50' | null {
  if (!Number.isFinite(value) || value < 0) return 'empty';
  return value % STEP === 0 ? null : 'notMultipleOf50';
}

export const normalizeName = (name: string) => name.trim().toLocaleLowerCase('fr');

export function namesError(names: string[]): 'tooFew' | 'tooMany' | 'blank' | 'duplicate' | null {
  if (names.length < MIN_PLAYERS) return 'tooFew';
  if (names.length > MAX_PLAYERS) return 'tooMany';
  const normalized = names.map(normalizeName);
  if (normalized.includes('')) return 'blank';
  return new Set(normalized).size === normalized.length ? null : 'duplicate';
}
