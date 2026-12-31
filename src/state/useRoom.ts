import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Gateway, Outcome } from '../data/gateway';
import { act, hostEdit, seatOf, undo, type Change, type Room } from '../data/room';
import { applyCorrection } from '../domain/edit';
import { replay } from '../domain/replay';
import { rights } from '../domain/rights';
import type { Game, NewAction } from '../domain/types';
import { justRecorded, type GameApi } from './useGame';

const NONE = { record: false, reset: false, undo: false, correct: false, managePlayers: false };

/** Refused when the game moved on since the screen that asks was drawn. */
const fromScreen = (seen: Game, change: Change): Change => (room) =>
  room.game.id !== seen.id || room.game.actions.length !== seen.actions.length
    || room.game.actions.at(-1)?.id !== seen.actions.at(-1)?.id
    ? 'notAllowed'
    : change(room);

/** A room and what this phone may do in it. `room` is undefined while loading, null when gone. */
export function useRoom(gateway: Gateway | null, code: string | null) {
  const [uid, setUid] = useState<string | null>(null);
  const [seen, setSeen] = useState<{ code: string; room: Room | null; online: boolean } | null>(null);
  const [problem, setProblem] = useState<Outcome | null>(null);

  useEffect(() => {
    if (!gateway || !code) return;
    let stop: (() => void) | undefined;
    let left = false;
    gateway.signIn().then((id) => {
      if (left) return;
      setUid(id);
      stop = gateway.watch(code, (room, online) => setSeen({ code, room, online }));
    }, () => { if (!left) setProblem('offline'); });
    return () => {
      left = true;
      stop?.();
    };
  }, [gateway, code]);

  const current = seen?.code === code ? seen : null;
  const room = current?.room;
  const online = current?.online ?? true;

  const run = useCallback(async (change: Change): Promise<Outcome> => {
    if (!gateway || !code) return 'offline';
    const outcome = await gateway.transact(code, change).catch(() => 'offline' as const);
    setProblem(outcome === 'ok' ? null : outcome);
    return outcome;
  }, [gateway, code]);

  const api = useMemo((): GameApi | null => {
    const seat = room && uid ? seatOf(room, uid) : null;
    // In the waiting room there is no game yet (and maybe no player at all).
    if (!room || !uid || !seat || room.status === 'lobby') return null;
    const { game } = room;
    const state = replay(game);
    const mine = seat.role === 'host' ? 'host' : seat.playerId;
    const play = (change: Change) => void run(fromScreen(game, change));
    const record = (action: NewAction) => {
      // A second tap on the same button, before the first one shows.
      if (justRecorded(game) && game.actions.at(-1)?.author === mine) return;
      play(act(uid, action));
    };
    return {
      game,
      state,
      rights: online && room.status === 'playing' ? rights(game, state, seat, room.undone) : NONE,
      me: seat.role === 'player' ? seat.playerId : undefined,
      addTurn: (playerId, points) => record({ type: 'turn', playerId, points }),
      reset: (playerId) => record({ type: 'reset', playerId }),
      addPlayer: (name) => record({ type: 'addPlayer', playerId: crypto.randomUUID(), name: name.trim() }),
      removePlayer: (playerId) => record({ type: 'removePlayer', playerId }),
      correct: (change) => play(hostEdit(uid, (g) => applyCorrection(g, change))),
      undo: () => play(undo(uid)),
    };
  }, [room, uid, online, run]);

  return { room, uid, online, problem, api, run };
}
