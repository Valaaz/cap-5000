import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, type Firestore } from 'firebase/firestore';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { act, join, launch, leave, newRoom, toStored, undo, hostEdit, type Change, type Room } from '../src/data/room';
import { applyCorrection, editTurn } from '../src/domain/edit';

let env: RulesTestEnvironment;
beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-cap5000',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});
afterAll(() => env.cleanup());
beforeEach(() => env.clearFirestore());

const db = (uid: string | null) =>
  (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore() as unknown as Firestore;
const ref = (uid: string | null, code = 'K7QM') => doc(db(uid), 'rooms', code);
const seed = (room: Room) =>
  env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore() as unknown as Firestore, 'rooms', 'K7QM'), toStored(room) as object);
  });
const after = (room: Room, ...changes: Change[]) =>
  changes.reduce((r, change) => {
    const next = change(r);
    if (typeof next === 'string') throw new Error(next);
    return next;
  }, room);
const write = (uid: string, room: Room) => setDoc(ref(uid), toStored(room) as object);

const lobby = () => after(newRoom('host', 'Tom', { target: 5000, opening: 750 }), join('lea', 'Léa'), join('paul', 'Paul'));
const playing = () => after(lobby(), launch());
const id = (room: Room, uid: string) => room.members[uid];
const turnOf = (room: Room, uid: string, points: number) => act(uid, { type: 'turn', playerId: id(room, uid), points });
/** Tom has played: Léa's turn. */
const started = () => {
  const room = playing();
  return after(room, turnOf(room, 'host', 800));
};
const tamper = (room: Room, change: (copy: Room) => void) => {
  const copy = structuredClone(room);
  change(copy);
  return copy;
};

describe('reading', () => {
  it('needs an identity and the code, and lists nothing', async () => {
    await seed(lobby());
    await assertSucceeds(getDoc(ref('someone')));
    await assertFails(getDoc(ref(null)));
    await assertFails(getDocs(collection(db('host'), 'rooms')));
  });
});

describe('the host', () => {
  it('creates, changes and deletes their room, and no other', async () => {
    const room = newRoom('host', 'Tom', { target: 5000, opening: 750 });
    await assertFails(write('intruder', room));
    await assertSucceeds(write('host', room));
    await assertSucceeds(write('host', after(room, hostEdit('host', (g) => ({ ...g, settings: { target: 3000, opening: 500 } })))));
    await assertFails(deleteDoc(ref('lea')));
    await assertSucceeds(deleteDoc(ref('host')));
  });
});

describe('the waiting room', () => {
  it('lets someone add themself, and only themself', async () => {
    const room = lobby();
    await seed(room);
    const joined = after(room, join('zoe', 'Zoé'));
    await assertFails(write('zoe', tamper(joined, (r) => { r.game.players[0].name = 'Pirate'; })));
    await assertFails(write('zoe', tamper(joined, (r) => { r.members.other = r.members.zoe; })));
    await assertFails(write('zoe', tamper(joined, (r) => { r.members.zoe = room.members.lea; })));
    await assertFails(write('zoe', tamper(joined, (r) => { r.hostId = 'zoe'; })));
    await assertSucceeds(write('zoe', joined));
  });

  it('is closed once the game started', async () => {
    const room = playing();
    await seed(room);
    await assertFails(write('zoe', after(tamper(room, (r) => { r.status = 'lobby'; }), join('zoe', 'Zoé'))));
  });

  it('lets a player leave without taking anyone else out', async () => {
    const room = lobby();
    await seed(room);
    const gone = after(room, leave('lea'));
    await assertFails(write('lea', tamper(gone, (r) => { r.game.players = [r.game.players[0]]; delete r.members.paul; })));
    await assertSucceeds(write('lea', gone));
  });
});

describe('a player during the game', () => {
  it('adds one action of their own, first or not', async () => {
    const fresh = after(playing(), hostEdit('host', (g) => ({ ...g, players: [g.players[1], g.players[0], g.players[2]] })));
    await seed(fresh);
    await assertSucceeds(write('lea', after(fresh, turnOf(fresh, 'lea', 800))));
    const room = started();
    await seed(room);
    await assertSucceeds(write('lea', after(room, turnOf(room, 'lea', 900))));
  });

  it('cannot write anything else', async () => {
    const room = started();
    await seed(room);
    const played = after(room, turnOf(room, 'lea', 900));
    const forged: Change[] = [
      (r) => tamper(r, (c) => { c.game.actions.at(-1)!.author = 'host'; }),
      (r) => tamper(r, (c) => { (c.game.actions.at(-1) as { playerId: string }).playerId = id(c, 'paul'); }),
      (r) => tamper(r, (c) => { c.game.actions.push({ ...c.game.actions.at(-1)!, id: 'again' }); }),
      (r) => tamper(r, (c) => { (c.game.actions[0] as { points: number }).points = 50; }),
      (r) => tamper(r, (c) => { c.game.settings.target = 900; }),
      (r) => tamper(r, (c) => { c.game.players.reverse(); }),
      (r) => tamper(r, (c) => { delete c.members.paul; }),
      (r) => tamper(r, (c) => { c.status = 'closed'; }),
      (r) => tamper(r, (c) => { c.hostId = 'lea'; }),
    ];
    for (const forge of forged) await assertFails(write('lea', after(played, forge)));
    await assertFails(write('zoe', played));
  });

  it('drops the host’s corrections when playing', async () => {
    const base = started();
    const room = after(base, hostEdit('host', (g) => applyCorrection(g, (x) => editTurn(x, x.actions[0].id, { points: 850 }))));
    await seed(room);
    const played = after(room, turnOf(room, 'lea', 900));
    await assertFails(write('lea', tamper(played, (r) => { r.game.corrections = room.game.corrections; })));
    await assertSucceeds(write('lea', played));
  });

  it('cannot take a turn back once the host corrected something', async () => {
    const base = started();
    const played = after(base, turnOf(base, 'lea', 900));
    const corrected = after(played, hostEdit('host', (g) => applyCorrection(g, (x) => editTurn(x, x.actions[0].id, { points: 850 }))));
    await seed(corrected);
    const forged = tamper(corrected, (c) => { c.game.actions = c.game.actions.slice(0, -1); c.undone = { [id(c, 'lea')]: 1 }; });
    await assertFails(write('lea', forged));
  });

  it('takes back their own last action only', async () => {
    const base = started();
    const room = after(base, turnOf(base, 'lea', 900));
    await seed(room);
    const back = after(room, undo('lea'));
    await assertFails(write('paul', back));
    await assertFails(write('lea', tamper(back, (r) => { r.game.actions = []; })));
    await assertSucceeds(write('lea', back));
  });

  it('can take back the very first action', async () => {
    const fresh = after(playing(), hostEdit('host', (g) => ({ ...g, players: [g.players[1], g.players[0], g.players[2]] })));
    const room = after(fresh, turnOf(fresh, 'lea', 800));
    await seed(room);
    await assertSucceeds(write('lea', after(room, undo('lea'))));
  });

  it('can quit, and nothing else changes', async () => {
    const room = started();
    await seed(room);
    await assertSucceeds(write('lea', after(room, leave('lea'))));
  });
});
