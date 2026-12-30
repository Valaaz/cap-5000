import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { emptyStore, saveStore } from './data/storage';
import { game } from './domain/test-helpers';
import { renderApp } from './test-app';
import type { Game } from './domain/types';

const button = (name: string) => screen.getByRole('button', { name });
const dialog = () => screen.getByRole('dialog');
const actions = () => (JSON.parse(localStorage.getItem('cap5000')!).current as Game).actions;
const open = (current: Game) => {
  saveStore(localStorage, { ...emptyStore(), current: { ...current, updatedAt: Date.now() } });
  renderApp();
  return userEvent.setup();
};

describe('confirming before undo', () => {
  it('says what will be undone, and does nothing if closed', async () => {
    const user = open(game(['Léa', 'Paul'], ['Léa', 800], ['Paul', 900]));
    await user.click(button('Annuler'));
    expect(dialog()).toHaveAccessibleName('Annuler le tour de Paul (+900) ?');
    await user.click(within(dialog()).getByRole('button', { name: 'Fermer' }));
    expect(actions()).toHaveLength(2);
  });

  it('undoes once confirmed', async () => {
    const user = open(game(['Léa', 'Paul'], ['Léa', 800], { reset: 'Léa' }));
    await user.click(button('Annuler'));
    expect(dialog()).toHaveAccessibleName('Annuler la remise à 0 de Léa ?');
    await user.click(button('Valider'));
    expect(actions()).toHaveLength(1);
  });

  it('also asks from the winner panel', async () => {
    const user = open(game(['Léa', 'Paul'], ['Léa', 5000], ['Paul', 0]));
    await user.click(button('Annuler le dernier tour'));
    expect(dialog()).toHaveAccessibleName('Annuler le tour de Paul (0) ?');
    expect(actions()).toHaveLength(2);
    await user.click(button('Valider'));
    expect(actions()).toHaveLength(1);
  });
});

it('shows the current turn number on the game screen', () => {
  open(game(['Léa', 'Paul'], ['Léa', 800], ['Paul', 900]));
  expect(screen.getByText('Tour 2')).toBeInTheDocument();
});
