import type { Gateway } from './gateway';

/**
 * The gateway of this build, or none when Firebase is not configured. Firebase is only loaded on
 * first use: playing on one phone never runs it.
 */
export function onlineGateway(env: ImportMetaEnv): Gateway | undefined {
  if (!env.VITE_FIREBASE_PROJECT_ID) return undefined;
  const config = {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    appId: env.VITE_FIREBASE_APP_ID,
  };
  let loaded: Promise<Gateway> | undefined;
  const load = () =>
    (loaded ??= import('./firebaseGateway')
      .then((m) => m.firebaseGateway(config, { emulator: env.VITE_FIREBASE_EMULATOR === '1' }))
      // A download that failed for lack of network is tried again next time.
      .catch((error) => { loaded = undefined; throw error; }));
  return {
    signIn: async () => (await load()).signIn(),
    create: async (code, room) => (await load()).create(code, room),
    watch(code, onRoom, onError) {
      let stop: (() => void) | undefined;
      let left = false;
      // A failed load shows as a failed sign-in first.
      void load().then((gateway) => { if (!left) stop = gateway.watch(code, onRoom, onError); }, () => {});
      return () => {
        left = true;
        stop?.();
      };
    },
    transact: async (code, change) => (await load()).transact(code, change),
    remove: async (code) => (await load()).remove(code),
  };
}
