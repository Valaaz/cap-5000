import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { firebaseGateway } from '../src/data/firebaseGateway';
import { act, join, launch, newRoom, type Room } from '../src/data/room';

const config = { projectId: 'demo-cap5000', apiKey: 'demo', appId: 'demo', authDomain: 'demo-cap5000.firebaseapp.com' };
const phone = (name: string) => firebaseGateway(config, { emulator: true, name });
const until = async (check: () => boolean) => {
  for (let i = 0; i < 100 && !check(); i++) await new Promise((done) => setTimeout(done, 50));
  expect(check()).toBe(true);
};

let env: Awaited<ReturnType<typeof initializeTestEnvironment>>;
beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-cap5000', firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
  await env.clearFirestore();
});
afterAll(() => env.cleanup());

describe('rooms on Firebase', () => {
  it('shares a game between two phones, one action at a time', async () => {
    const host = phone('host');
    const lea = phone('lea');
    const hostId = await host.signIn();
    const leaId = await lea.signIn();
    expect(leaId).not.toBe(hostId);

    const room = newRoom(hostId, 'Tom', { target: 5000, opening: 750 });
    expect(await host.create('K7QM', room)).toBe(true);
    expect(await lea.create('K7QM', newRoom(leaId, 'Léa', room.game.settings))).toBe(false);
    expect(await lea.transact('ZZZZ', join(leaId, 'Léa'))).toBe('closed');

    let seen: Room | null = null;
    let online = false;
    const stop = lea.watch('K7QM', (next, isOnline) => { seen = next; online = isOnline; });
    expect(await lea.transact('K7QM', join(leaId, 'Léa'))).toBe('ok');
    expect(await host.transact('K7QM', launch())).toBe('ok');
    await until(() => seen?.status === 'playing' && online);

    // Both note Tom's turn at once: the second one finds it already played.
    const tom = seen!.members[hostId];
    const note = (uid: string) => act(uid, { type: 'turn', playerId: tom, points: 800 });
    const once = (uid: string) => (current: Room) =>
      current.game.actions.length ? ('notAllowed' as const) : note(uid)(current);
    const outcomes = await Promise.all([host.transact('K7QM', once(hostId)), host.transact('K7QM', once(hostId))]);
    expect(outcomes.sort()).toEqual(['notAllowed', 'ok']);
    await until(() => seen?.game.actions.length === 1);

    // Léa's turn, then a write the rules refuse.
    const mine = seen!.members[leaId];
    expect(await lea.transact('K7QM', act(leaId, { type: 'turn', playerId: mine, points: 900 }))).toBe('ok');
    expect(await lea.transact('K7QM', (r) => ({ ...r, status: 'closed' }))).toBe('notAllowed');
    stop();
    await host.remove('K7QM');
    await host.remove('K7QM');
  }, 20_000); // many round trips on an emulator that has just started

  it('gives one identity to two first sign-ins at once', async () => {
    const twice = phone('twice');
    const [a, b] = await Promise.all([twice.signIn(), twice.signIn()]);
    expect(a).toBe(b);
  });

  it('takes in everyone who scans the code at the same moment', async () => {
    const host = phone('host-many');
    const hostId = await host.signIn();
    await host.create('MANY', newRoom(hostId, 'Tom', { target: 5000, opening: 750 }));
    const guests = ['a', 'b', 'c', 'd', 'e'].map((n) => ({ n, gateway: phone(`guest-${n}`) }));
    const ids = await Promise.all(guests.map((g) => g.gateway.signIn()));
    const outcomes = await Promise.all(guests.map((g, i) => g.gateway.transact('MANY', join(ids[i], g.n))));
    expect(outcomes).toEqual(['ok', 'ok', 'ok', 'ok', 'ok']);
  });
});
