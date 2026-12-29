import { fr } from './fr';

export type MessageKey = keyof typeof fr;

export function t(key: MessageKey, vars: Record<string, string | number> = {}): string {
  return fr[key].replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? ''));
}
