import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../../App';
import { emptyStore, saveStore } from '../../data/storage';
import { game } from '../../domain/test-helpers';

const open = async () => {
  const current = game(['Léa', 'Paul', 'Marie'], ['Léa', 800], ['Paul', 900], ['Marie', 800]);
  saveStore(localStorage, { ...emptyStore(), current: { ...current, updatedAt: Date.now() } });
  render(<App />);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Classement' }));
  return user;
};
const button = (name: string) => screen.getByRole('button', { name });

describe('LeaderboardScreen and TableScreen', () => {
  it('ranks players by total', async () => {
    await open();
    expect(screen.getAllByRole('listitem').slice(0, 3).map((li) => li.textContent)).toEqual([
      expect.stringContaining('Paul'),
      expect.stringContaining('Marie'),
      expect.stringContaining('Léa'),
    ]);
  });

  it('shows the total above the turn points, and marks a reset cell', async () => {
    const user = await open();
    await user.click(button('Voir le tableau détaillé'));
    const [lea, paul] = within(screen.getAllByRole('row')[1]).getAllByRole('cell');
    expect(paul.textContent).toBe('900+900');
    expect(lea.textContent).toBe('0+800remis à 0');
  });

  it('comes back with the Android back button', async () => {
    const user = await open();
    await user.click(button('Voir le tableau détaillé'));
    history.back();
    await screen.findByRole('button', { name: 'Voir le tableau détaillé' });
  });

  it('adds a player from the settings and refuses a duplicate name', async () => {
    const user = await open();
    await user.click(button('Réglages'));
    const field = screen.getByRole('textbox', { name: 'Nom du joueur' });
    await user.type(field, 'léa');
    expect(button('Ajouter un joueur')).toBeDisabled();
    await user.clear(field);
    await user.type(field, 'Tom');
    await new Promise((done) => setTimeout(done, 0));
    await user.click(button('Ajouter un joueur'));
    expect(JSON.parse(localStorage.getItem('cap5000')!).current.actions.at(-1)).toMatchObject({ type: 'addPlayer', name: 'Tom' });
  });

  it('applies the dark theme', async () => {
    const user = await open();
    await user.click(button('Réglages'));
    await user.click(button('Sombre'));
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
