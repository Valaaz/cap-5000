import { getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously } from 'firebase/auth';
import {
  connectFirestoreEmulator, deleteDoc, doc, getFirestore, initializeFirestore, onSnapshot, runTransaction,
} from 'firebase/firestore';
import type { Gateway } from './gateway';
import { fromStored, toStored, type Room } from './room';
import { transport } from './webkit';

type Options = { emulator?: boolean; name?: string };

const code = (error: unknown) => (error as { code?: string }).code;
// Node, where the gateway is tested, has a `navigator` without `onLine`.
const connected = () => navigator.onLine !== false;

export function firebaseGateway(config: FirebaseOptions, { emulator, name = '[DEFAULT]' }: Options = {}): Gateway {
  const known = getApps().find((app) => app.name === name);
  const app = known ?? initializeApp(config, name);
  const auth = getAuth(app);
  // Settings can only be given once, before the first use. Node, where this is tested, has no browser.
  const db = known ? getFirestore(app) : initializeFirestore(app, transport(globalThis.navigator?.userAgent ?? ''));
  if (emulator && !known) {
    const host = typeof location === 'undefined' ? '127.0.0.1' : location.hostname;
    connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, host, 8088);
  }
  const room = (roomCode: string) => doc(db, 'rooms', roomCode);

  // Shared: two first sign-ins at once would make two identities.
  let signing: Promise<string> | undefined;
  const identify = async () => {
    await auth.authStateReady();
    return (auth.currentUser ?? (await signInAnonymously(auth)).user).uid;
  };

  return {
    signIn: () => (signing ??= identify().catch((error) => { signing = undefined; throw error; })),

    create: (roomCode, fresh) =>
      runTransaction(db, async (transaction) => {
        if ((await transaction.get(room(roomCode))).exists()) return false;
        transaction.set(room(roomCode), toStored(fresh) as object);
        return true;
      }),

    watch(roomCode, onRoom, onError) {
      let latest: Room | null | undefined;
      let cached = true;
      let stop = () => {};
      let again: ReturnType<typeof setTimeout> | undefined;
      let wait = 1_000;
      let stopped = false;
      const emit = () => { if (latest !== undefined) onRoom(latest, connected() && !cached); };
      // Firestore drops a listener that failed for good: a new one is needed.
      const listen = () => {
        stop = onSnapshot(room(roomCode), { includeMetadataChanges: true }, (snapshot) => {
          wait = 1_000;
          cached = snapshot.metadata.fromCache;
          // "Not there", said by an empty cache, means nothing.
          if (snapshot.exists()) latest = fromStored(snapshot.data());
          else if (!cached) latest = null;
          emit();
        }, (error) => {
          cached = true;
          emit();
          if (stopped) return;
          onError?.(error);
          again = setTimeout(listen, wait);
          wait = Math.min(wait * 2, 30_000);
        });
      };
      listen();
      const target = typeof window === 'undefined' ? null : window;
      target?.addEventListener('online', emit);
      target?.addEventListener('offline', emit);
      return () => {
        stopped = true;
        clearTimeout(again);
        stop();
        target?.removeEventListener('online', emit);
        target?.removeEventListener('offline', emit);
      };
    },

    async transact(roomCode, change) {
      if (!connected()) return 'offline';
      const attempt = () =>
        runTransaction(db, async (transaction) => {
          const snapshot = await transaction.get(room(roomCode));
          if (!snapshot.exists()) return 'closed';
          const current = fromStored(snapshot.data());
          const next = change(current);
          if (typeof next === 'string') return next;
          if (next !== current) transaction.set(room(roomCode), toStored(next) as object);
          return 'ok';
        });
      // When someone else writes between our read and our write, the rules compare with their
      // version and refuse, which Firestore does not retry: read again and reapply the change.
      for (let tries = 1; ; tries++) {
        try {
          return await attempt();
        } catch (error) {
          if (code(error) !== 'permission-denied') return 'offline';
          if (tries === 8) return 'notAllowed';
          await new Promise((done) => setTimeout(done, Math.random() * 100 * tries));
        }
      }
    },

    async remove(roomCode) {
      // Refused when the room is already gone: nothing left to do then.
      await deleteDoc(room(roomCode)).catch((error) => { if (code(error) !== 'permission-denied') throw error; });
    },
  };
}
