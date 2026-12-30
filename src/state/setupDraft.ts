// The app reloads itself when an update arrives: names being typed must survive that.
const KEY = 'cap5000.draft';

export function readDraft(): string[] | null {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    return Array.isArray(value) ? value.map(String) : null;
  } catch {
    return null;
  }
}

export function writeDraft(names: string[] | null) {
  try {
    if (names?.some((n) => n.trim())) sessionStorage.setItem(KEY, JSON.stringify(names));
    else sessionStorage.removeItem(KEY);
  } catch {
    // storage blocked: the draft is a comfort, nothing more
  }
}
