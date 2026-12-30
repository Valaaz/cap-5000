import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { emptyStore, saveStore, type Store } from './data/storage';
import { game } from './domain/test-helpers';
import type { Game } from './domain/types';

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const recent = (g: Game, id: string): Game => ({ ...g, id, updatedAt: Date.now() });
const open = (store: Partial<Store>) => {
  saveStore(localStorage, { ...emptyStore(), ...store });
  render(<App />);
  return userEvent.setup();
};
const archive = () => [
  recent(game(['Léa', 'Paul'], ['Léa', 800], ['Paul', 900]), 'old'),
  recent(game(['Marie', 'Tom'], ['Marie', 5000], ['Tom', 750]), 'won'),
  recent(game(['Zoé', 'Ali']), 'never-played'),
];

describe('home menu', () => {
  it('opens on the menu and resumes the running game', async () => {
    const user = open({ current: recent(game(['Léa', 'Paul'], ['Léa', 800]), 'now') });
    expect(screen.queryByRole('button', { name: 'Au tour de Paul' })).not.toBeInTheDocument();
    await user.click(button('Reprendre la partie'));
    expect(screen.getByRole('button', { name: 'Au tour de Paul' })).toBeInTheDocument();
    await user.click(button('Accueil'));
    expect(button('Reprendre la partie')).toBeInTheDocument();
  });

  it('offers only a new game on first launch', async () => {
    const user = open({});
    expect(screen.queryByRole('button', { name: 'Reprendre la partie' })).not.toBeInTheDocument();
    await user.click(button('Nouvelle partie'));
    expect(screen.getByRole('textbox', { name: 'Nom du joueur 1' })).toBeInTheDocument();
  });
});

describe('past games', () => {
  it('lists the played games, latest first, with their winner', async () => {
    const user = open({ archive: archive() });
    await user.click(button('Parties passées'));
    const rows = screen.getAllByRole('listitem').map((li) => li.textContent);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toContain('Marie a gagné');
    expect(rows[1]).toContain('Non terminée');
    expect(rows[1]).toContain('Léa, Paul');
  });

  it('shows the ranking, then the detailed table, without editing', async () => {
    const user = open({ archive: archive() });
    await user.click(button('Parties passées'));
    await user.click(button(/Léa, Paul/));
    const ranking = screen.getAllByRole('listitem').map((li) => li.textContent);
    expect(ranking).toEqual(['1Paul900', '2Léa800']);
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(3);
    expect(within(table).queryByRole('button')).not.toBeInTheDocument();
  });

  it('includes a finished game that has not been replaced yet', async () => {
    const user = open({ current: recent(game(['Léa', 'Paul'], ['Léa', 5000], ['Paul', 0]), 'now') });
    await user.click(button('Parties passées'));
    expect(screen.getByRole('listitem')).toHaveTextContent('Léa a gagné');
  });

  it('says when there is nothing yet', async () => {
    const user = open({});
    await user.click(button('Parties passées'));
    expect(screen.getByText('Aucune partie passée pour le moment.')).toBeInTheDocument();
  });

  it('comes back one level at a time with the Android back button', async () => {
    const user = open({ archive: archive() });
    await user.click(button('Parties passées'));
    await user.click(button(/Léa, Paul/));
    history.back();
    await screen.findByRole('button', { name: /Marie, Tom/ });
    await new Promise((done) => setTimeout(done, 30));
    history.back();
    await screen.findByRole('button', { name: 'Nouvelle partie' });
  });
});

it('highlights the name of the player on the game screen', async () => {
  const user = open({ current: recent(game(['Léa', 'Paul']), 'now') });
  await user.click(button('Reprendre la partie'));
  expect(screen.getByText('Léa', { selector: 'button span' })).toBeInTheDocument();
});

it('keeps past games 6 months by default, and lets that be changed', async () => {
  const fourMonths = 120 * 24 * 3_600_000;
  const old = { ...recent(game(['Léa', 'Paul'], ['Léa', 800]), 'old'), updatedAt: Date.now() - fourMonths };
  const user = open({ archive: [old] });
  await user.click(button('Parties passées'));
  expect(button('6 mois')).toHaveAttribute('aria-pressed', 'true');
  await user.click(button('3 mois'));
  await user.click(button('Valider'));
  const saved = () => JSON.parse(localStorage.getItem('cap5000')!) as Store;
  expect(saved().prefs.retentionMonths).toBe(3);
  // nothing is erased until the next launch, so a slip can be undone
  expect(screen.getByRole('button', { name: /Léa, Paul/ })).toBeInTheDocument();
  cleanup();
  render(<App />);
  await userEvent.setup().click(button('Parties passées'));
  expect(screen.queryByRole('button', { name: /Léa, Paul/ })).not.toBeInTheDocument();
});
