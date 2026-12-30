import { replay } from './replay';
import { rounds } from './rounds';
import type { Action, Game, GameState, PlayerId, TurnAction } from './types';

const withActions = (game: Game, actions: Action[]): Game => ({ ...game, actions });

/** Records a correction so that it is what "undo" takes back. */
export const applyCorrection = (game: Game, change: (game: Game) => Game): Game => {
  const next = change(game);
  return next === game ? game : { ...next, corrections: [...(game.corrections ?? []), game.actions] };
};

export function undoLast(game: Game): Game {
  const previous = game.corrections?.at(-1);
  if (previous) return { ...game, actions: previous, corrections: game.corrections!.slice(0, -1) };
  const last = replay(game).log.at(-1);
  // A turn that no longer counts is not "the last thing done": removing it would lose it unseen.
  if (last?.ignored && (last.action.type === 'turn' || last.action.type === 'reset')) return game;
  return withActions(game, game.actions.slice(0, -1));
}

export const deleteAction = (game: Game, actionId: string) =>
  withActions(game, game.actions.filter((a) => a.id !== actionId));

export const editTurn = (game: Game, actionId: string, patch: { points?: number; playerId?: PlayerId }) =>
  withActions(
    game,
    game.actions.map((a) => (a.id === actionId && a.type === 'turn' ? { ...a, ...patch } : a)),
  );

export function insertTurn(game: Game, beforeActionId: string, turn: TurnAction): Game {
  const index = game.actions.findIndex((a) => a.id === beforeActionId);
  if (index < 0 || game.actions.some((a) => a.id === turn.id)) return game;
  return withActions(game, [...game.actions.slice(0, index), turn, ...game.actions.slice(index)]);
}

export type Moment = { playerId: PlayerId; turn: number };

/** What a correction would change. `zombie`, `winner` and `turn` are undefined when they stay the same. */
export type Changes = {
  totals: { playerId: PlayerId; before: number; after: number }[];
  gone: PlayerId[];
  opening: { playerId: PlayerId; opened: boolean }[];
  lostResets: Moment[];
  newResets: Moment[];
  keptResets: Moment[];
  newLost: Moment[];
  zombie?: GameState['zombie'];
  winner?: PlayerId | null;
  turn?: PlayerId;
  ignored: number;
};

type Event = { playerId: PlayerId; actionId: string };

/** Automatic resets, lost turns and manual resets, keyed by action so both states compare. */
function events(state: GameState) {
  const rows = rounds(state);
  const resets = new Map<string, Event>();
  const lost = new Map<string, Event>();
  const manual = new Map<string, Event & { wiped: number }>();
  for (const { action, refused, resets: victims, wiped, ignored } of state.log) {
    if (ignored) continue;
    const actionId = action.id;
    for (const playerId of victims) resets.set(`${actionId}:${playerId}`, { playerId, actionId });
    if (refused) lost.set(actionId, { playerId: action.playerId, actionId });
    if (action.type === 'reset') manual.set(actionId, { playerId: action.playerId, actionId, wiped: wiped! });
  }
  /** Row of the table holding this action, 0 if it is not shown. */
  const turnOf = ({ actionId }: Event) =>
    rows.findIndex((row) => Object.values(row).some((c) => c.turnId === actionId || c.resetIds?.includes(actionId))) + 1;
  return { resets, lost, manual, turnOf };
}

const missingFrom = (from: Map<string, Event>, other: Map<string, Event>) =>
  [...from].filter(([key]) => !other.has(key)).map(([, event]) => event);

export function diff(before: GameState, after: GameState): Changes {
  const was = events(before);
  const is = events(after);
  // The person is looking at the table before the correction: use its numbering when possible.
  const moment = (event: Event): Moment => ({
    playerId: event.playerId,
    turn: was.turnOf(event) || is.turnOf(event),
  });
  const ignored = (s: GameState) => s.log.filter((e) => e.ignored).length;
  const everyone = [...new Set([...before.order, ...after.order])];
  const stay = everyone.filter((id) => before.players[id] && after.players[id]);
  const zombie = (s: GameState) => (s.winnerId ? null : s.zombie);
  const sameZombie = JSON.stringify(zombie(before)) === JSON.stringify(zombie(after));

  return {
    totals: everyone
      .filter((id) => after.players[id])
      .map((playerId) => ({
        playerId,
        before: before.players[playerId]?.total ?? 0,
        after: after.players[playerId].total,
      }))
      .filter((t) => t.before !== t.after),
    gone: everyone.filter((id) => !after.players[id]),
    opening: stay
      .filter((id) => before.players[id].opened !== after.players[id].opened)
      .map((playerId) => ({ playerId, opened: after.players[playerId].opened })),
    lostResets: missingFrom(was.resets, is.resets).map(moment),
    newResets: missingFrom(is.resets, was.resets).map(moment),
    keptResets: [...is.manual]
      .filter(([key, reset]) => was.manual.has(key) && was.manual.get(key)!.wiped !== reset.wiped)
      .map(([, reset]) => moment(reset)),
    newLost: missingFrom(is.lost, was.lost).map(moment),
    // A round that simply ends in a win is told by `winner`.
    zombie: sameZombie || after.winnerId ? undefined : after.zombie,
    winner: after.winnerId === before.winnerId ? undefined : after.winnerId,
    turn: after.winnerId || after.currentPlayerId === before.currentPlayerId ? undefined : after.currentPlayerId,
    ignored: Math.max(0, ignored(after) - ignored(before)),
  };
}
