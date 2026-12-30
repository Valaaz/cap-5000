import type { Game, GameState } from '../../domain/types';
import { t } from '../../i18n';

/** The question to ask before undoing: what "undo" is about to take back. */
export function undoTitle(game: Game, state: GameState) {
  if (game.corrections?.length) return t('undoCorrection');
  const action = game.actions.at(-1);
  if (!action) return '';
  const name = state.players[action.playerId]?.name ?? '';
  if (action.type === 'turn') {
    if (state.log.at(-1)?.refused) return t('undoRefused', { name, points: action.points });
    return t('undoTurn', { name, points: action.points ? `+${action.points}` : '0' });
  }
  const keys = { reset: 'undoReset', addPlayer: 'undoAdd', removePlayer: 'undoRemove' } as const;
  return t(keys[action.type], { name });
}
