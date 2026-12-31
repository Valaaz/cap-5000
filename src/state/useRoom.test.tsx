import { act as settle, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { memoryServer } from '../data/memoryGateway';
import { join, launch, newRoom } from '../data/room';
import { useRoom } from './useRoom';

const tick = () => settle(async () => {});

async function twoPhones() {
  const server = memoryServer();
  const host = server.phone('host');
  const lea = server.phone('u-lea');
  await host.create('K7QM', newRoom('host', 'Tom', { target: 5000, opening: 750 }));
  await host.transact('K7QM', join('u-lea', 'Léa'));
  await host.transact('K7QM', launch());
  const hostSide = renderHook(() => useRoom(host, 'K7QM'));
  const leaSide = renderHook(() => useRoom(lea, 'K7QM'));
  await tick();
  return { server, host: hostSide.result, lea: leaSide.result };
}
const tom = (api: { game: { players: { id: string }[] } }) => api.game.players[0].id;

describe('two phones in a room', () => {
  it('see each other play, with their own rights', async () => {
    const { host, lea } = await twoPhones();
    expect(host.current.api!.rights.record).toBe(true);
    expect(lea.current.api!.rights.record).toBe(false);
    expect(lea.current.api!.me).toBe(lea.current.api!.game.players[1].id);
    await settle(async () => host.current.api!.addTurn(tom(host.current.api!), 800));
    expect(lea.current.api!.state.players[tom(lea.current.api!)].total).toBe(800);
    expect(lea.current.api!.rights.record).toBe(true);
  });

  it('write nothing from a screen that is behind', async () => {
    const { host } = await twoPhones();
    const stale = host.current.api!;
    await settle(async () => stale.addTurn(tom(stale), 800));
    await settle(async () => stale.addTurn(tom(stale), 900));
    expect(host.current.api!.game.actions).toHaveLength(1);
    expect(host.current.problem).toBe('notAllowed');
  });

  it('cannot write while offline, and catches up afterwards', async () => {
    const { server, host, lea } = await twoPhones();
    await settle(async () => server.setOnline('u-lea', false));
    expect(lea.current.online).toBe(false);
    expect(lea.current.api!.rights).toMatchObject({ record: false, undo: false });
    await settle(async () => host.current.api!.addTurn(tom(host.current.api!), 800));
    expect(lea.current.api!.game.actions).toHaveLength(0);
    await settle(async () => server.setOnline('u-lea', true));
    expect(lea.current.api!.game.actions).toHaveLength(1);
    expect(lea.current.online).toBe(true);
  });
});
