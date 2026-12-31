import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test-app';
import { emptyStore, saveStore } from '../../data/storage';
import { game } from '../../domain/test-helpers';
import type { Game } from '../../domain/types';

const open = (current: Game) => {
  saveStore(localStorage, { ...emptyStore(), current: { ...current, updatedAt: Date.now() } });
  renderApp();
  return userEvent.setup();
};
const saved = () => JSON.parse(localStorage.getItem('cap5000')!).current as Game;
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const type = async (user: ReturnType<typeof userEvent.setup>, digits: string) => {
  await user.click(button('Noter les points'));
  for (const d of digits) await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: d }));
};

const example = () => game(['Léa', 'Paul', 'Marie'], ['Léa', 2350], ['Paul', 2850], ['Marie', 1900]);

describe('GameScreen', () => {
  it('shows the current player, the closest target and the closest threat', () => {
    open(example());
    expect(screen.getByRole('button', { name: 'Au tour de Léa' })).toBeInTheDocument();
    expect(screen.getByText('Pour mettre Paul à 0').parentElement!.parentElement).toHaveTextContent('500');
    expect(screen.getByText('Marie peut te mettre à 0').parentElement!.parentElement).toHaveTextContent('450');
  });

  it('shows the reset warning before validating', async () => {
    const user = open(example());
    await type(user, '500');
    expect(screen.getByRole('dialog')).toHaveTextContent('Total 2850 : Paul retombe à 0');
  });

  it('disables Valider on 520', async () => {
    const user = open(example());
    await type(user, '520');
    expect(button('Valider')).toBeDisabled();
    expect(screen.getByRole('dialog')).toHaveTextContent('Le score doit être un multiple de 50');
  });

  it('records one turn on double tap, without undoing it', async () => {
    const user = open(example());
    await type(user, '500');
    await user.dblClick(button('Valider'));
    await user.click(button('Annuler'));
    expect(saved().actions).toHaveLength(4);
  });

  it('asks before a lost turn, then records it once', async () => {
    const user = open(example());
    await user.click(button('Tour perdu'));
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Tour perdu pour Léa ?');
    expect(saved().actions).toHaveLength(3);
    await user.dblClick(button('Valider'));
    expect(saved().actions).toHaveLength(4);
    expect(saved().actions.at(-1)).toMatchObject({ playerId: 'Léa', points: 0 });
  });

  it('asks which player to reset, then confirms', async () => {
    const user = open(example());
    await user.click(button('Mettre à 0'));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Paul' }));
    expect(saved().actions).toHaveLength(3);
    expect(screen.getByRole('dialog')).toHaveTextContent('Mettre Paul à 0 ?');
    await user.click(button('Valider'));
    expect(saved().actions.at(-1)).toMatchObject({ type: 'reset' });
  });

  it('can note a score for another player', async () => {
    const user = open(example());
    await user.click(button('Au tour de Léa'));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Marie' }));
    expect(screen.getByRole('button', { name: 'Vue de Marie' })).toBeInTheDocument();
    await type(user, '100');
    await user.click(button('Valider'));
    expect(saved().actions.at(-1)).toMatchObject({ playerId: 'Marie', points: 100 });
  });

  it('shows the winner and blocks further scores', () => {
    open(game(['Léa', 'Paul'], ['Léa', 5000], ['Paul', 0]));
    expect(screen.getByRole('dialog')).toHaveTextContent('Léa gagne !');
    expect(button('Noter les points')).toBeDisabled();
  });

  it('announces the zombie round', () => {
    open(game(['Léa', 'Paul'], ['Léa', 5000]));
    expect(screen.getByText(/Léa est à 5000/)).toHaveTextContent('Encore 1 joueur');
  });
});
