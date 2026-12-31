import type { GameState, PlayerId } from './types';

/** Who reset this player since their last turn, if anyone did. */
export function resetBy(state: GameState, playerId: PlayerId): PlayerId | null {
  for (let i = state.log.length - 1; i >= 0; i--) {
    const { action, resets, by, wiped, ignored } = state.log[i];
    if (ignored) continue;
    if (action.type === 'turn') {
      if (action.playerId === playerId) return null;
      if (resets.includes(playerId)) return action.playerId;
    }
    if (action.type === 'reset' && action.playerId === playerId && wiped) return by !== playerId ? by! : null;
  }
  return null;
}
