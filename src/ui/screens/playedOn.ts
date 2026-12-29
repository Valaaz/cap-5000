import type { Game } from '../../domain/types';

export const playedOn = (game: Game) =>
  new Date(game.updatedAt).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
