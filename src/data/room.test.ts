import { describe, expect, it } from 'vitest';
import { replay } from '../domain/replay';
import { applyCorrection, editTurn } from '../domain/edit';
import {
  act, backToLobby, close, fromStored, hostEdit, join, launch, leave, newCode, newRoom, parseCode, seatOf, toStored,
  undo, type Change, type Refused, type Room,
} from './room';

const settings = { target: 5000, opening: 750 };
/** Applies changes that must all be accepted. */
const after = (room: Room, ...changes: Change[]) =>
  changes.reduce((r, change) => {
    const next = change(r);
    if (typeof next === 'string') throw new Error(next);
    return next;
  }, room);
const lobby = () => after(newRoom('host', 'Tom', settings), join('u-lea', 'Léa'), join('u-paul', 'Paul'));
const started = () => after(lobby(), launch());
const names = (room: Room) => room.game.players.map((p) => p.name);
const id = (room: Room, uid: string) => room.members[uid];
const turn = (room: Room, uid: string, playerUid: string, points: number) =>
  act(uid, { type: 'turn', playerId: id(room, playerUid), points })(room);
const play = (room: Room, uid: string, points: number) => turn(room, uid, uid, points) as Room;
const refusal = (result: Room | Refused) => (typeof result === 'string' ? result : null);

describe('joining', () => {
  it('adds the player in order and remembers the phone', () => {
    const room = lobby();
    expect(names(room)).toEqual(['Tom', 'Léa', 'Paul']);
    expect(seatOf(room, 'host')).toEqual({ role: 'host' });
    expect(seatOf(room, 'u-lea')).toEqual({ role: 'player', playerId: room.game.players[1].id });
    expect(seatOf(room, 'stranger')).toBeNull();
  });

  it('refuses a taken or blank name, a started or closed room, a 21st player', () => {
    expect(refusal(join('u', ' léa ')(lobby()))).toBe('duplicate');
    expect(refusal(join('u', '  ')(lobby()))).toBe('blank');
    expect(refusal(join('u', 'Zoé')(started()))).toBe('started');
    expect(refusal(join('u', 'Zoé')(after(lobby(), close())))).toBe('closed');
    let full = lobby();
    for (let i = 4; i <= 20; i++) full = after(full, join(`u${i}`, `P${i}`));
    expect(refusal(join('u21', 'P21')(full))).toBe('full');
  });

  it('gives a returning phone its seat back without a second player', () => {
    expect(after(started(), join('u-lea', 'Autre')).game.players).toHaveLength(3);
  });

  it('lets a player leave: gone from the lobby, the place stays during a game', () => {
    expect(names(after(lobby(), leave('u-lea')))).toEqual(['Tom', 'Paul']);
    const room = after(started(), leave('u-lea'));
    expect(names(room)).toContain('Léa');
    expect(room.members['u-lea']).toBeUndefined();
  });
});

describe('playing', () => {
  it('needs two players to start', () => {
    expect(refusal(launch()(newRoom('host', 'Tom', settings)))).toBe('notAllowed');
  });

  it('lets a player note only their own turn, and the host anyone’s', () => {
    const room = started();
    expect(refusal(turn(room, 'u-lea', 'u-lea', 800))).toBe('notAllowed');
    expect(refusal(turn(room, 'host', 'u-lea', 800))).toBeNull();
    const toLea = play(room, 'host', 800);
    expect(refusal(turn(toLea, 'u-lea', 'u-paul', 800))).toBe('notAllowed');
    const noted = play(toLea, 'u-lea', 900);
    expect(noted.game.actions.at(-1)!.author).toBe(id(noted, 'u-lea'));
    expect(toLea.game.actions.at(-1)!.author).toBe('host');
  });

  it('refuses before the start', () => {
    expect(refusal(turn(lobby(), 'host', 'host', 800))).toBe('notAllowed');
  });

  it('drops the corrections as soon as someone plays', () => {
    const one = play(started(), 'host', 800);
    const corrected = after(one, hostEdit('host', (g) => applyCorrection(g, (x) => editTurn(x, x.actions[0].id, { points: 900 }))));
    expect(corrected.game.corrections).toHaveLength(1);
    expect(play(corrected, 'u-lea', 800).game.corrections).toBeUndefined();
  });

  it('takes back a turn once', () => {
    const noted = play(play(started(), 'host', 800), 'u-lea', 900);
    const back = after(noted, undo('u-lea'));
    expect(back.game.actions).toHaveLength(1);
    expect(replay(back.game).currentPlayerId).toBe(id(back, 'u-lea'));
    expect(refusal(undo('u-lea')(play(back, 'u-lea', 1000)))).toBe('notAllowed');
    expect(refusal(undo('u-paul')(noted))).toBe('notAllowed');
  });

  it('keeps corrections for the host', () => {
    expect(refusal(hostEdit('u-lea', (g) => g)(started()))).toBe('notAllowed');
  });
});

describe('the next game in the same room', () => {
  it('keeps the players of the last one and opens the door again', () => {
    let room = play(started(), 'host', 800);
    room = after(room,
      act('host', { type: 'addPlayer', playerId: 'mamie', name: 'Mamie' }),
      act('host', { type: 'removePlayer', playerId: id(room, 'u-paul') }),
      backToLobby());
    expect(room.status).toBe('lobby');
    expect(room.game.actions).toEqual([]);
    expect(names(room)).toEqual(['Tom', 'Léa', 'Mamie']);
    expect(room.members['u-paul']).toBeUndefined();
    expect(names(after(room, join('u-zoe', 'Zoé')))).toContain('Zoé');
  });

  it('drops the phone of a player the host removes in the lobby', () => {
    const room = lobby();
    const without = after(room, hostEdit('host', (g) => ({ ...g, players: g.players.filter((p) => p.name !== 'Léa') })));
    expect(without.members['u-lea']).toBeUndefined();
    expect(without.members.host).toBeDefined();
  });
});

describe('what goes online', () => {
  it('survives the round trip, with three corrections at most and nothing undefined', () => {
    let room = play(started(), 'host', 800);
    for (let i = 1; i <= 5; i++)
      room = after(room, hostEdit('host', (g) => applyCorrection(g, (x) => editTurn(x, x.actions[0].id, { points: 800 + i * 50 }))));
    const stored = toStored(room) as { game: { corrections: { actions: unknown[] }[] } };
    expect(stored.game.corrections).toHaveLength(3);
    expect(Array.isArray(stored.game.corrections[0])).toBe(false);
    const back = fromStored(stored);
    expect(back.game.corrections).toEqual(room.game.corrections!.slice(-3));
    expect(back.game.actions).toEqual(room.game.actions);
    const fresh = toStored(play(room, 'u-lea', 800)) as { game: object };
    expect('corrections' in fresh.game).toBe(false);
  });
});

describe('the code', () => {
  it('is read from typing or from the QR code, and nothing else', () => {
    expect(parseCode(' k7qm ')).toBe('K7QM');
    expect(parseCode('CAP5000:K7QM')).toBe('K7QM');
    expect(parseCode('https://x.y')).toBeNull();
    expect(parseCode('K0QM')).toBeNull();
  });

  it('never uses characters that look alike', () => {
    let step = 0;
    const seen = Array.from({ length: 40 }, () => newCode(() => (step++ % 32) / 32)).join('');
    expect(seen).not.toMatch(/[0O1I]/);
    expect(newCode()).toMatch(/^.{4}$/);
  });
});

it('leaves out of the next game a player who quit during this one, but not one without a phone', () => {
  const settings = { target: 5000, opening: 750 };
  const run = (room: Room, ...changes: Change[]) => changes.reduce((r, change) => change(r) as Room, room);
  const playing = run(newRoom('host', 'Tom', settings), join('lea', 'Léa'),
    hostEdit('host', (g) => ({ ...g, players: [...g.players, { id: 'mamie', name: 'Mamie' }] })), launch(), leave('lea'));
  expect(playing.game.players).toHaveLength(3); // their place stays until the game is over
  expect(run(playing, backToLobby()).game.players.map((p) => p.name)).toEqual(['Tom', 'Mamie']);
});

it('lets the others play when the host is not one of the players', () => {
  const run = (room: Room, ...changes: Change[]) => changes.reduce((r, change) => change(r) as Room, room);
  const start = newRoom('host', 'Tom', { target: 5000, opening: 750 });
  const playing = run(start, join('lea', 'Léa'), join('paul', 'Paul'),
    hostEdit('host', (g) => ({ ...g, players: g.players.filter((p) => p.name !== 'Tom') })), launch());
  const played = run(playing,
    act('lea', { type: 'turn', playerId: playing.members.lea, points: 800 }),
    act('paul', { type: 'turn', playerId: playing.members.paul, points: 900 }));
  expect(played.game.actions).toHaveLength(2);
  expect(seatOf(played, 'host')).toEqual({ role: 'host' });
});
