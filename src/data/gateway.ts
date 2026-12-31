import type { Change, Refused, Room } from './room';

export type Outcome = 'ok' | Refused | 'offline';

/** Where rooms live. Each phone has its own, with its own identity. */
export type Gateway = {
  signIn(): Promise<string>;
  /** False when the code is already taken. */
  create(code: string, room: Room): Promise<boolean>;
  /** `onError` hears why the room stopped coming; the gateway keeps trying. */
  watch(code: string, onRoom: (room: Room | null, online: boolean) => void, onError?: (error: unknown) => void): () => void;
  /** Applies the change to the latest room, or writes nothing. */
  transact(code: string, change: Change): Promise<Outcome>;
  remove(code: string): Promise<void>;
};
