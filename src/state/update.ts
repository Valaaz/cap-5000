import { useSyncExternalStore } from 'react';

// A new version waits here until the app can reload without interrupting anyone.
let pending: (() => void) | null = null;
const listeners = new Set<() => void>();

export function offerUpdate(apply: (() => void) | null) {
  pending = apply;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const usePendingUpdate = () => useSyncExternalStore(subscribe, () => pending);
