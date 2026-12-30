import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { emptyStore, saveStore } from './data/storage';
import { game } from './domain/test-helpers';
import { renderApp } from './test-app';
import type { Game } from './domain/types';

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const dialog = () => screen.getByRole('dialog');
const open = (current: Game) => {
  saveStore(localStorage, { ...emptyStore(), current: { ...current, updatedAt: Date.now() } });
  renderApp();
  return userEvent.setup();
};
type User = ReturnType<typeof userEvent.setup>;
const toSettings = async (user: User) => {
  await user.click(button('Classement'));
  await user.click(button('Réglages'));
};
const actions = () => (JSON.parse(localStorage.getItem('cap5000')!).current as Game).actions;
const won = () => game(['Léa', 'Paul'], ['Léa', 5000], ['Paul', 800]);

afterEach(() => vi.restoreAllMocks());

describe('after a victory', () => {
  it('shows the winner instead of whose turn it is', async () => {
    const user = open(won());
    await user.click(within(dialog()).getByRole('button', { name: 'Fermer' }));
    expect(button('Léa gagne !')).toBeInTheDocument();
    expect(screen.queryByText(/Au tour de/)).not.toBeInTheDocument();
    await user.click(button('Classement'));
    expect(screen.getByText('Vainqueur')).toBeInTheDocument();
    expect(screen.queryByText('À toi de jouer')).not.toBeInTheDocument();
  });

  it('no longer offers to change the players', async () => {
    const user = open(won());
    await user.click(within(dialog()).getByRole('button', { name: 'Fermer' }));
    await toSettings(user);
    expect(screen.queryByRole('textbox', { name: 'Nom du joueur' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retirer Léa' })).not.toBeInTheDocument();
  });
});

it('disables « Mettre à 0 » when everyone is at 0', () => {
  open(game(['Léa', 'Paul']));
  expect(button('Mettre à 0')).toBeDisabled();
});

it('says why a player cannot be added', async () => {
  const user = open(game(['Léa', 'Paul']));
  await toSettings(user);
  await user.type(screen.getByRole('textbox', { name: 'Nom du joueur' }), 'léa');
  expect(dialog()).toHaveTextContent('Deux joueurs ont le même nom');
});

it('opens the causing turn from a received reset', async () => {
  const user = open(game(['Léa', 'Paul'], ['Léa', 800], ['Paul', 900], ['Léa', 100]));
  await user.click(button('Classement'));
  await user.click(button('Voir le tableau détaillé'));
  // Paul's 900 row: Léa reaches 900 in the next row and resets him there, without his own turn.
  await user.click(button('Corriger : tour 2 de Paul'));
  expect(dialog()).toHaveAccessibleName('Tour 2 de Léa');
  expect(dialog()).toHaveTextContent('Ce tour a remis Paul à 0.');
});

it('can remove either of two manual resets sharing a cell', async () => {
  const user = open(game(['Léa', 'Paul'], ['Léa', 800], ['Paul', 900], ['Léa', 50], { reset: 'Paul' }, ['Paul', 800], { reset: 'Paul' }));
  await user.click(button('Classement'));
  await user.click(button('Voir le tableau détaillé'));
  await user.click(button('Corriger : tour 2 de Paul'));
  expect(button('Supprimer la remise à 0 n°1')).toBeInTheDocument();
  await user.click(button('Supprimer la remise à 0 n°2'));
  await user.click(button('Valider la correction'));
  expect(actions()).toHaveLength(5);
});

it('keeps the names being typed through an update reload, and only then', async () => {
  render(<App />);
  const user = userEvent.setup();
  await user.click(button('Nouvelle partie'));
  await user.type(screen.getByRole('textbox', { name: 'Nom du joueur 1' }), 'Zoé');
  const kept = sessionStorage.getItem('cap5000.draft')!;
  cleanup(); // leaving the screen normally forgets the draft
  expect(sessionStorage.getItem('cap5000.draft')).toBeNull();
  sessionStorage.setItem('cap5000.draft', kept); // a reload runs no cleanup
  render(<App />);
  expect(screen.getByRole('textbox', { name: 'Nom du joueur 1' })).toHaveValue('Zoé');
});

it('offers the installation help on an iPad, which poses as a Mac', () => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15');
  Object.defineProperty(navigator, 'maxTouchPoints', { value: 5, configurable: true });
  render(<App />);
  expect(screen.getByRole('dialog', { name: 'Installer sur iPhone' })).toBeInTheDocument();
  Object.defineProperty(navigator, 'maxTouchPoints', { value: 0, configurable: true });
});

it('closes a panel with the Escape key', async () => {
  const user = open(game(['Léa', 'Paul']));
  await user.click(button('Noter les points'));
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
