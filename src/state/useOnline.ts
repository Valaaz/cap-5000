import { useSyncExternalStore } from 'react';

const subscribe = (changed: () => void) => {
  window.addEventListener('online', changed);
  window.addEventListener('offline', changed);
  return () => {
    window.removeEventListener('online', changed);
    window.removeEventListener('offline', changed);
  };
};

/** False means no network for sure; true does not promise that the server can be reached. */
export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine !== false);
