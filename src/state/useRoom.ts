import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { answered } from '../data/answered';
import type { Gateway, Outcome } from '../data/gateway';
import { act, hostEdit, seatOf, undo, type Change, type Room } from '../data/room';
import { applyCorrection } from '../domain/edit';
import { replay } from '../domain/replay';
import { rights } from '../domain/rights';
import type { Game, NewAction } from '../domain/types';
import { justRecorded, type GameApi } from './useGame';

export const NONE = { record: false, reset: false, undo: false, correct: false, managePlayers: false };

const PROBLEM_SHOWN = 6000;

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
  // 'slow': no answer yet to a write, which may still go through.
  const [problem, setProblem] = useState<Outcome | 'slow' | null>(null);
  // Why the room stopped coming.
  const [failed, setFailed] = useState<unknown>(null);

  const [writing, setWriting] = useState(0);
  const inFlight = useRef(0);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const [attempt, setAttempt] = useState(0);
  // A sign-in that failed for lack of network is tried again when it comes back, or on demand.
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  useEffect(() => {
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [retry]);

  useEffect(() => {
    if (!gateway || !code) return;
    let stop: (() => void) | undefined;
    let left = false;
    gateway.signIn().then((id) => {
      if (left) return;
      setUid(id);
      setProblem(null);
      stop = gateway.watch(code, (room, online) => {
        if (online) setFailed(null);
        setSeen({ code, room, online });
      }, setFailed);
    }, () => { if (!left) setProblem('offline'); });
    return () => {
      left = true;
      stop?.();
      setFailed(null);
    };
  }, [gateway, code, attempt]);

  // A message about one failed write, not a state to keep on screen.
  useEffect(() => {
    if (!problem) return;
    const timer = setTimeout(() => setProblem(null), PROBLEM_SHOWN);
    return () => clearTimeout(timer);
  }, [problem]);

  const current = seen?.code === code ? seen : null;
  const room = current?.room;
  const online = current?.online ?? true;

  // Writes of this phone go one after the other: two at once could land in the wrong order.
  const run = useCallback((change: Change): Promise<Outcome> => {
    if (!gateway || !code) return Promise.resolve('offline');
    setWriting(++inFlight.current);
    setProblem(null);
    let slow = false;
    const send = () => answered(gateway.transact(code, change)).catch((error) => {
      slow = !(error as { code?: string }).code;
      return 'offline' as const;
    });
    // Nothing waiting: start at once.
    const sent = (inFlight.current === 1 ? send() : queue.current.then(send)).then((outcome) => {
      setWriting(--inFlight.current);
      setProblem(slow ? 'slow' : outcome === 'ok' ? null : outcome);
      return outcome;
    });
    queue.current = sent;
    return sent;
  }, [gateway, code]);

  const api = useMemo((): GameApi | null => {
    const seat = room && uid ? seatOf(room, uid) : null;
    // In the waiting room there is no game yet (and maybe no player at all).
    if (!room || !uid || !seat || room.status === 'lobby') return null;
    const { game } = room;
    const state = replay(game);
    const mine = seat.role === 'host' ? 'host' : seat.playerId;
    // A tap during a write is a second tap: the screen does not show the first one yet.
    const play = (change: Change) => { if (!inFlight.current) void run(fromScreen(game, change)); };
    const record = (action: NewAction) => {
      // A second tap on the same button, before the first one shows.
      if (justRecorded(game) && game.actions.at(-1)?.author === mine) return;
      play(act(uid, action));
    };
    return {
      game,
      state,
      // A tap made now would be ignored: the buttons say so.
      writing: writing > 0,
      rights: online && room.status === 'playing' ? rights(game, state, seat, room.undone) : NONE,
      me: seat.role === 'player' ? seat.playerId : undefined,
      self: room.members[uid],
      // The host notes their own turn, and those of the players who have no phone.
      entersFor: seat.role === 'host'
        ? (id) => id === state.currentPlayerId && (id === room.members[uid] || !Object.values(room.members).includes(id))
        : undefined,
      addTurn: (playerId, points) => record({ type: 'turn', playerId, points }),
      reset: (playerId) => record({ type: 'reset', playerId }),
      addPlayer: (name) => record({ type: 'addPlayer', playerId: crypto.randomUUID(), name: name.trim() }),
      removePlayer: (playerId) => record({ type: 'removePlayer', playerId }),
      correct: (change) => play(hostEdit(uid, (g) => applyCorrection(g, change))),
      undo: () => play(undo(uid)),
    };
  }, [room, uid, online, writing, run]);

  return { room, uid, online, problem, failed, writing: writing > 0, api, run, retry };
}
