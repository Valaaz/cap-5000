import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from './test-app';
import { emptyStore, loadStore, saveStore } from './data/storage';
import { replay } from './domain/replay';
import { rounds } from './domain/rounds';
import { game } from './domain/test-helpers';

const button = (name: string) => screen.getByRole('button', { name });
const seed = (current = game(['Léa', 'Paul'])) =>
  saveStore(localStorage, { ...emptyStore(), current: { ...current, updatedAt: Date.now() } });
const tick = () => new Promise((done) => setTimeout(done, 30));

afterEach(() => vi.restoreAllMocks());

describe('Android back button', () => {
  it('goes table → leaderboard → game', async () => {
    seed();
    renderApp();
    const user = userEvent.setup();
    await user.click(button('Classement'));
    await user.click(button('Voir le tableau détaillé'));
    history.back();
    await screen.findByRole('button', { name: 'Voir le tableau détaillé' });
    await tick();
    history.back();
    await screen.findByRole('button', { name: 'Au tour de Léa' });
  });

  it('leaves no dead history entry behind after closing from the interface', async () => {
    await tick();
    history.replaceState('base', '');
    seed();
    renderApp();
    const user = userEvent.setup();
    await user.click(button('Noter les points'));
    await user.click(button('Fermer'));
    await user.click(button('Classement'));
    await user.click(button('Retour'));
    await user.click(button('Accueil'));
    await waitFor(() => expect(history.state).toBe('base'));
  });
});

describe('storage trouble', () => {
  it('starts and warns when the browser blocks storage', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    renderApp();
    expect(screen.getByRole('alert')).toHaveTextContent('Impossible d’enregistrer');
  });

  it.each([
    { version: 1, current: null, archive: [], prefs: null },
    { version: 1, current: { id: 'x' }, archive: [], prefs: {} },
  ])('treats a damaged store as unreadable instead of crashing: %j', (damaged) => {
    localStorage.setItem('cap5000', JSON.stringify(damaged));
    expect(loadStore(localStorage).corrupted).toBe(true);
  });

  it('never overwrites an unreadable save that could not be copied', async () => {
    localStorage.setItem('cap5000', '{oops');
    const write = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key.startsWith('cap5000.backup')) throw new DOMException('full', 'QuotaExceededError');
      write.call(this, key, value);
    });
    renderApp();
    const user = userEvent.setup();
    await user.click(button('Nouvelle partie'));
    await user.type(screen.getByRole('textbox', { name: 'Nom du joueur 1' }), 'Léa');
    await user.type(screen.getByRole('textbox', { name: 'Nom du joueur 2' }), 'Paul');
    await user.click(button('Commencer la partie'));
    expect(localStorage.getItem('cap5000')).toBe('{oops');
    expect(screen.getByRole('alert')).toHaveTextContent('Impossible d’enregistrer');
  });

  it('keeps the first backup when the save is damaged a second time', () => {
    localStorage.setItem('cap5000', '{first');
    loadStore(localStorage);
    localStorage.setItem('cap5000', '{second');
    loadStore(localStorage);
    expect(localStorage.getItem('cap5000.backup')).toBe('{first');
  });
});

it('keeps the reset mark when the victim plays later in the same row', () => {
  const rows = rounds(replay(game(['A', 'B'], ['A', 800], ['B', 1000], ['A', 200], ['B', 800])));
  expect(rows[1].B).toMatchObject({ points: 800, total: 800, reset: true });
});

it('still records turns when the phone clock moved back', async () => {
  const current = game(['Léa', 'Paul'], ['Léa', 800]);
  current.actions[0].at = Date.now() + 3_600_000;
  seed(current);
  renderApp();
  const user = userEvent.setup();
  await user.click(button('Tour perdu'));
  await user.click(button('Valider'));
  expect(JSON.parse(localStorage.getItem('cap5000')!).current.actions).toHaveLength(2);
});

it('shows the play order and the zombie round on the leaderboard', async () => {
  seed(game(['Léa', 'Paul'], ['Léa', 800], ['Paul', 5000]));
  renderApp();
  await userEvent.setup().click(button('Classement'));
  expect(screen.getByText(/Paul est à 5000/)).toBeInTheDocument();
  const [first, second] = screen.getAllByRole('listitem');
  expect(first).toHaveTextContent(/^2Paul/);
  expect(second).toHaveTextContent(/^1Léa/);
});

it('prefills a new game with the players still there', async () => {
  seed(game(['Léa', 'Paul'], { add: 'Tom' }, { remove: 'Paul' }));
  renderApp();
  const user = userEvent.setup();
  await user.click(button('Classement'));
  await user.click(button('Réglages'));
  await user.click(button('Terminer et nouvelle partie'));
  expect(screen.getAllByRole('textbox').map((i) => (i as HTMLInputElement).value)).toEqual(['Léa', 'Tom']);
});
