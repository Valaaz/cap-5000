import type { Action, Entry, Game, GameState, PlayerState, TurnAction } from './types';

const newPlayer = (id: string, name: string): PlayerState => ({
  id,
  name,
  total: 0,
  opened: false,
  removed: false,
});

/** The whole game state, recomputed from the list of actions. Nothing here is stored. */
export function replay(game: Game): GameState {
  const state: GameState = {
    order: game.players.map((p) => p.id),
    players: Object.fromEntries(game.players.map((p) => [p.id, newPlayer(p.id, p.name)])),
    currentPlayerId: game.players[0].id,
    zombie: null,
    winnerId: null,
    log: [],
  };
  for (const action of game.actions) state.log.push(apply(state, game, action));
  return state;
}

function apply(state: GameState, game: Game, action: Action): Entry {
  const entry: Entry = { action, total: 0, resets: [], ignored: false };
  const player = state.players[action.playerId];
  if (state.winnerId) return { ...entry, total: player?.total ?? 0, ignored: true };

  if (action.type === 'addPlayer') {
    if (player) return { ...entry, ignored: true };
    state.players[action.playerId] = newPlayer(action.playerId, action.name);
    state.order.push(action.playerId);
    state.zombie?.pending.push(action.playerId);
    return entry;
  }
  if (!player || player.removed) return { ...entry, ignored: true };

  if (action.type === 'turn') playTurn(state, game, action, entry);
  if (action.type === 'reset') {
    entry.wiped = player.total;
    entry.by = state.currentPlayerId;
    player.total = 0;
  }
  if (action.type === 'removePlayer') {
    player.removed = true;
    if (state.zombie) state.zombie.pending = without(state.zombie.pending, player.id);
    if (state.currentPlayerId === player.id) state.currentPlayerId = nextAfter(state, player.id);
  }

  settleZombie(state, game);
  entry.total = player.total;
  return entry;
}

const without = (ids: string[], id: string) => ids.filter((other) => other !== id);

/** Cancels the round if its holder lost their place, ends the game if everyone else played. */
function settleZombie(state: GameState, game: Game) {
  const { zombie } = state;
  if (!zombie) return;
  const holder = state.players[zombie.holderId];
  if (holder.removed || holder.total !== game.settings.target) state.zombie = null;
  else if (zombie.pending.length === 0) state.winnerId = holder.id;
  else {
    let next = state.currentPlayerId;
    while (!zombie.pending.includes(next)) next = nextAfter(state, next);
    state.currentPlayerId = next;
  }
}

function playTurn(state: GameState, game: Game, action: TurnAction, entry: Entry) {
  const { target, opening } = game.settings;
  const player = state.players[action.playerId];
  const { points } = action;

  if (!player.opened && points > 0 && points < opening) entry.refused = 'belowOpening';
  else if (player.total + points > target) entry.refused = 'overTarget';
  else if (points > 0) {
    player.opened = true;
    player.total += points;
    for (const other of Object.values(state.players)) {
      if (other.id !== player.id && !other.removed && other.total === player.total) {
        other.total = 0;
        entry.resets.push(other.id);
      }
    }
  }
  if (state.zombie) state.zombie.pending = without(state.zombie.pending, player.id);
  if (!entry.refused && points > 0 && player.total === target) {
    const others = state.order.filter((id) => id !== player.id && !state.players[id].removed);
    state.zombie = { holderId: player.id, pending: others };
  }
  state.currentPlayerId = nextAfter(state, player.id);
}

function nextAfter(state: GameState, id: string): string {
  const start = state.order.indexOf(id);
  for (let i = 1; i <= state.order.length; i++) {
    const candidate = state.order[(start + i) % state.order.length];
    if (!state.players[candidate].removed) return candidate;
  }
  return id;
}
