import { undoLast } from '../domain/edit';
import { replay } from '../domain/replay';
import { rights, turnKey, type Seat, type Undone } from '../domain/rights';
import type { Action, Game, NewAction, PlayerId, Settings } from '../domain/types';
import { MAX_PLAYERS, MIN_PLAYERS, normalizeName } from '../domain/validate';

/** A shared game. Phones are told apart by their anonymous identity (`uid`). */
export type Room = {
  hostId: string;
  status: 'lobby' | 'playing' | 'closed';
  createdAt: number;
  members: Record<string, PlayerId>;
  game: Game;
  undone: Undone;
  /** Who played this game from their own phone, to tell a departed player from one without. */
  phones?: PlayerId[];
};

export type Refused = 'closed' | 'started' | 'duplicate' | 'full' | 'blank' | 'notAllowed';
/** Applied to the latest room: either the new room, or why nothing must be written. */
export type Change = (room: Room) => Room | Refused;

const newId = () => crypto.randomUUID();
const freshGame = (settings: Settings, players: Game['players']): Game =>
  ({ id: newId(), createdAt: Date.now(), updatedAt: Date.now(), settings, players, actions: [] });
const withGame = (room: Room, game: Game): Room => ({ ...room, game: { ...game, updatedAt: Date.now() } });

export function newRoom(hostId: string, hostName: string, settings: Settings): Room {
  const host = { id: newId(), name: hostName.trim() };
  return {
    hostId, status: 'lobby', createdAt: Date.now(),
    members: { [hostId]: host.id }, game: freshGame(settings, [host]), undone: {},
  };
}

export function seatOf(room: Room, uid: string): Seat | null {
  if (uid === room.hostId) return { role: 'host' };
  const playerId = room.members[uid];
  return playerId ? { role: 'player', playerId } : null;
}

export const join = (uid: string, name: string): Change => (room) => {
  if (room.status === 'closed') return 'closed';
  if (room.members[uid]) return room;
  if (room.status !== 'lobby') return 'started';
  const taken = normalizeName(name);
  if (!taken) return 'blank';
  const { players } = room.game;
  if (players.some((p) => normalizeName(p.name) === taken)) return 'duplicate';
  if (players.length >= MAX_PLAYERS) return 'full';
  const player = { id: newId(), name: name.trim() };
  return withGame(
    { ...room, members: { ...room.members, [uid]: player.id } },
    { ...room.game, players: [...players, player] },
  );
};

export const leave = (uid: string): Change => (room) => {
  const { [uid]: playerId, ...members } = room.members;
  if (!playerId) return room;
  if (room.status !== 'lobby') return { ...room, members };
  return withGame({ ...room, members }, { ...room.game, players: room.game.players.filter((p) => p.id !== playerId) });
};

export const launch = (): Change => (room) =>
  room.status === 'lobby' && room.game.players.length >= MIN_PLAYERS
    ? { ...room, status: 'playing', phones: Object.values(room.members) }
    : 'notAllowed';

/** Same room, same code: the players of the last game wait for the next one. */
export const backToLobby = (): Change => (room) => {
  if (room.status === 'closed') return 'closed';
  const state = replay(room.game);
  // Their place was kept until the end of the game, not beyond.
  const present = new Set(Object.values(room.members));
  const gone = (id: PlayerId) => !!room.phones?.includes(id) && !present.has(id);
  const players = state.order
    .map((id) => state.players[id])
    .filter((p) => !p.removed && !gone(p.id))
    .map(({ id, name }) => ({ id, name }));
  const members = Object.fromEntries(Object.entries(room.members)
    .filter(([uid, id]) => uid === room.hostId || players.some((p) => p.id === id)));
  return { ...room, status: 'lobby', members, game: freshGame(room.game.settings, players), undone: {} };
};

export const close = (): Change => (room) => ({ ...room, status: 'closed' });

export const act = (uid: string, action: NewAction): Change => (room) => {
  if (room.status === 'closed') return 'closed';
  const seat = seatOf(room, uid);
  if (!seat || room.status !== 'playing') return 'notAllowed';
  if (seat.role === 'player') {
    const may = rights(room.game, replay(room.game), seat, room.undone);
    const allowed = action.type === 'turn' ? may.record && action.playerId === seat.playerId
      : action.type === 'reset' && may.reset;
    if (!allowed) return 'notAllowed';
  }
  const author = seat.role === 'host' ? 'host' : seat.playerId;
  const actions = [...room.game.actions, { ...action, id: newId(), at: Date.now(), author } as Action];
  const { corrections: _, ...game } = room.game;
  return withGame(room, { ...game, actions });
};

export const undo = (uid: string): Change => (room) => {
  const seat = seatOf(room, uid);
  if (!seat || room.status !== 'playing') return 'notAllowed';
  if (seat.role === 'host') {
    const game = undoLast(room.game);
    return game === room.game ? 'notAllowed' : withGame(room, game);
  }
  if (!rights(room.game, replay(room.game), seat, room.undone).undo) return 'notAllowed';
  const last = room.game.actions.at(-1)!;
  return withGame(
    { ...room, undone: { ...room.undone, [seat.playerId]: turnKey(room.game, last) } },
    { ...room.game, actions: room.game.actions.slice(0, -1) },
  );
};

/** Everything only the host does: corrections, order, settings, players without a phone. */
export const hostEdit = (uid: string, edit: (game: Game) => Game): Change => (room) => {
  if (uid !== room.hostId) return 'notAllowed';
  const game = edit(room.game);
  if (game === room.game) return room;
  if (room.status !== 'lobby') return withGame(room, game);
  // A player taken off the waiting room loses their seat.
  const members = Object.fromEntries(Object.entries(room.members)
    .filter(([member, id]) => member === room.hostId || game.players.some((p) => p.id === id)));
  return withGame({ ...room, members }, game);
};

/** A player without a phone, checked against whoever joined while their name was typed. */
export const addGuest = (uid: string, name: string): Change => (room) => {
  if (uid !== room.hostId) return 'notAllowed';
  if (room.status !== 'lobby') return 'started';
  const { players } = room.game;
  if (players.some((p) => normalizeName(p.name) === normalizeName(name))) return 'duplicate';
  if (players.length >= MAX_PLAYERS) return 'full';
  return withGame(room, { ...room.game, players: [...players, { id: newId(), name: name.trim() }] });
};

// A document is limited to 1 MB and every correction is a copy of the whole list.
const KEPT_CORRECTIONS = 3;

/** The database takes neither arrays of arrays nor `undefined`. */
export function toStored(room: Room): unknown {
  const { corrections, ...game } = room.game;
  const kept = corrections?.slice(-KEPT_CORRECTIONS).map((actions) => ({ actions }));
  return JSON.parse(JSON.stringify({ ...room, game: { ...game, ...(kept?.length && { corrections: kept }) } }));
}

export function fromStored(data: unknown): Room {
  const room = data as Omit<Room, 'game'> & { game: Omit<Game, 'corrections'> & { corrections?: { actions: Action[] }[] } };
  const { corrections, ...game } = room.game;
  return { ...room, game: { ...game, ...(corrections && { corrections: corrections.map((c) => c.actions) }) } };
}

// No 0/O nor 1/I: the code is read out loud and typed.
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const CODE = new RegExp(`^[${ALPHABET}]{4}$`);

export const newCode = (random: () => number = Math.random) =>
  Array.from({ length: 4 }, () => ALPHABET[Math.floor(random() * ALPHABET.length)]).join('');

/** A typed code, or what the QR code holds. */
export function parseCode(text: string): string | null {
  const code = text.replace(/\s/g, '').toUpperCase().replace(/^CAP5000:/, '');
  return CODE.test(code) ? code : null;
}
