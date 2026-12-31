import { getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously } from 'firebase/auth';
import {
  connectFirestoreEmulator, deleteDoc, doc, getFirestore, onSnapshot, runTransaction,
} from 'firebase/firestore';
import type { Gateway } from './gateway';
import { fromStored, toStored, type Room } from './room';

type Options = { emulator?: boolean; name?: string };

const code = (error: unknown) => (error as { code?: string }).code;
// Node, where the gateway is tested, has a `navigator` without `onLine`.
const connected = () => navigator.onLine !== false;

export function firebaseGateway(config: FirebaseOptions, { emulator, name = '[DEFAULT]' }: Options = {}): Gateway {
  const known = getApps().find((app) => app.name === name);
  const app = known ?? initializeApp(config, name);
  const auth = getAuth(app);
  const db = getFirestore(app);
  if (emulator && !known) {
    const host = typeof location === 'undefined' ? '127.0.0.1' : location.hostname;
    connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, host, 8080);
  }
  const room = (roomCode: string) => doc(db, 'rooms', roomCode);

  return {
    async signIn() {
      await auth.authStateReady();
      return (auth.currentUser ?? (await signInAnonymously(auth)).user).uid;
    },

    create: (roomCode, fresh) =>
      runTransaction(db, async (transaction) => {
        if ((await transaction.get(room(roomCode))).exists()) return false;
        transaction.set(room(roomCode), toStored(fresh) as object);
        return true;
      }),

    watch(roomCode, onRoom) {
      let latest: Room | null | undefined;
      let cached = true;
      const emit = () => { if (latest !== undefined) onRoom(latest, connected() && !cached); };
      const stop = onSnapshot(room(roomCode), { includeMetadataChanges: true }, (snapshot) => {
        cached = snapshot.metadata.fromCache;
        // "Not there", said by an empty cache, means nothing.
        if (snapshot.exists()) latest = fromStored(snapshot.data());
        else if (!cached) latest = null;
        emit();
      }, () => { cached = true; emit(); });
      const target = typeof window === 'undefined' ? null : window;
      target?.addEventListener('online', emit);
      target?.addEventListener('offline', emit);
      return () => {
        stop();
        target?.removeEventListener('online', emit);
        target?.removeEventListener('offline', emit);
      };
    },

    async transact(roomCode, change) {
      if (!connected()) return 'offline';
      try {
        return await runTransaction(db, async (transaction) => {
          const snapshot = await transaction.get(room(roomCode));
          if (!snapshot.exists()) return 'closed';
          const current = fromStored(snapshot.data());
          const next = change(current);
          if (typeof next === 'string') return next;
          if (next !== current) transaction.set(room(roomCode), toStored(next) as object);
          return 'ok';
        });
      } catch (error) {
        return code(error) === 'permission-denied' ? 'notAllowed' : 'offline';
      }
    },

    async remove(roomCode) {
      // Refused when the room is already gone: nothing left to do then.
      await deleteDoc(room(roomCode)).catch((error) => { if (code(error) !== 'permission-denied') throw error; });
    },
  };
}
