import type { Gateway } from './gateway';
import { fromStored, toStored, type Room } from './room';

type Watcher = { uid: string; code: string; notify: (room: Room | null, online: boolean) => void };

/** A server in memory, for the tests: several phones, any of which can lose the network. */
export function memoryServer() {
  const rooms = new Map<string, unknown>();
  const watchers = new Set<Watcher>();
  const offline = new Set<string>();
  const last = new Map<Watcher, Room | null>();

  const read = (code: string) => (rooms.has(code) ? fromStored(rooms.get(code)) : null);
  const send = (watcher: Watcher) => {
    const online = !offline.has(watcher.uid);
    if (online) last.set(watcher, read(watcher.code));
    watcher.notify(last.get(watcher) ?? null, online);
  };
  const publish = (code: string) =>
    watchers.forEach((w) => { if (w.code === code && !offline.has(w.uid)) send(w); });
  const write = (code: string, room: Room) => {
    rooms.set(code, toStored(room));
    publish(code);
  };

  const phone = (uid: string): Gateway => ({
    signIn: async () => uid,
    create: async (code, room) => {
      if (rooms.has(code)) return false;
      write(code, room);
      return true;
    },
    watch: (code, notify) => {
      const watcher = { uid, code, notify };
      watchers.add(watcher);
      send(watcher);
      return () => void watchers.delete(watcher);
    },
    transact: async (code, change) => {
      if (offline.has(uid)) return 'offline';
      const room = read(code);
      if (!room) return 'closed';
      const next = change(room);
      if (typeof next === 'string') return next;
      if (next !== room) write(code, next);
      return 'ok';
    },
    remove: async (code) => {
      rooms.delete(code);
      publish(code);
    },
  });

  return {
    phone,
    setOnline(uid: string, online: boolean) {
      if (online) offline.delete(uid);
      else offline.add(uid);
      watchers.forEach((w) => { if (w.uid === uid) send(w); });
    },
  };
}
