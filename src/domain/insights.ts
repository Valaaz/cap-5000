import type { GameState, PlayerId, Settings } from './types';

export type Gap = { playerId: PlayerId; gap: number };

/** Gaps to the other players: `ahead` can be reset by me, `behind` can reset me. */
export function insights(state: GameState, settings: Settings, playerId: PlayerId) {
  const mine = state.players[playerId].total;
  const others = Object.values(state.players).filter((p) => p.id !== playerId && !p.removed);
  const byGap = (a: Gap, b: Gap) => a.gap - b.gap;
  const ahead = others
    .filter((p) => p.total > mine)
    .map((p) => ({ playerId: p.id, gap: p.total - mine }))
    .sort(byGap);
  const behind = others
    .filter((p) => p.total < mine)
    .map((p) => ({ playerId: p.id, gap: mine - p.total }))
    .sort(byGap);
  return { remaining: settings.target - mine, ahead, behind };
}
