// Small defects left since the first version.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { memoryServer } from './data/memoryGateway';
import { emptyStore, saveStore } from './data/storage';
import { applyCorrection, editTurn } from './domain/edit';
import { game } from './domain/test-helpers';
import type { Game } from './domain/types';
import { renderApp } from './test-app';
import { SortableList } from './ui/components/SortableList';

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const wait = (ms = 30) => act(() => new Promise<void>((done) => setTimeout(done, ms)));
const seed = (current: Game) => saveStore(localStorage, { ...emptyStore(), current: { ...current, updatedAt: Date.now() } });
const won = () => game(['Léa', 'Paul'], ['Léa', 5000], ['Paul', 0]);

afterEach(() => vi.restoreAllMocks());

describe('the back button', () => {
  it('closes the winner panel before leaving the game', async () => {
    seed(won());
    renderApp();
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Léa gagne !');
    await wait();
    act(() => history.back());
    await wait();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(button('Classement')).toBeInTheDocument();
  });

  it('keeps the names being typed for a new game', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(button('Nouvelle partie'));
    await user.type(screen.getByRole('textbox', { name: 'Nom du joueur 1' }), 'Zoé');
    await wait();
    act(() => history.back());
    await wait();
    await user.click(button('Nouvelle partie'));
    expect(screen.getByRole('textbox', { name: 'Nom du joueur 1' })).toHaveValue('Zoé');
  });
});

describe('names proposed for a new game', () => {
  it('follow the current game when nothing was typed', async () => {
    seed(game(['Léa', 'Paul'], ['Léa', 800]));
    render(<App />);
    const user = userEvent.setup();
    await user.click(button('Nouvelle partie'));
    await wait();
    act(() => history.back());
    await wait();
    await user.click(button('Reprendre la partie'));
    await user.click(button('Classement'));
    await user.click(button('Réglages'));
    await user.type(within(screen.getByRole('dialog')).getByRole('textbox'), 'Zoé');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Ajouter un joueur' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Fermer' }));
    await wait();
    act(() => history.back()); // the leaderboard
    await wait();
    await user.click(button('Accueil'));
    await user.click(button('Nouvelle partie'));
    expect(screen.getByRole('textbox', { name: 'Nom du joueur 3' })).toHaveValue('Zoé');
  });
});

describe('dragging a row', () => {
  function List() {
    const [items, setItems] = useState([{ id: 'A' }, { id: 'B' }, { id: 'C' }]);
    return <SortableList items={items} onReorder={setItems} label={(i) => i.id} renderItem={(i) => <span>{i.id}</span>} />;
  }
  const rows = () => screen.getAllByRole('listitem');
  const grab = (name: RegExp, pointerId: number, clientY: number) =>
    fireEvent.pointerDown(button(name), { pointerId, clientY, button: 0 });

  it('ignores a second finger', () => {
    render(<List />);
    grab(/Déplacer A/, 1, 100);
    grab(/Déplacer C/, 2, 300);
    fireEvent.pointerMove(window, { pointerId: 2, clientY: 500 });
    fireEvent.pointerUp(window, { pointerId: 2 });
    fireEvent.pointerMove(window, { pointerId: 1, clientY: 104 });
    expect(rows()[0].style.transform).toContain('translateY(4px)');
    fireEvent.pointerUp(window, { pointerId: 1 });
  });

  it('scrolls the page when the finger reaches its edge, until it is lifted', async () => {
    const scroll = vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
    render(<List />);
    grab(/Déplacer A/, 1, 100);
    fireEvent.pointerMove(window, { pointerId: 1, clientY: window.innerHeight - 10 });
    await wait(80);
    expect(scroll).toHaveBeenCalledWith(0, expect.any(Number));
    fireEvent.pointerUp(window, { pointerId: 1 });
    const calls = scroll.mock.calls.length;
    await wait(80);
    expect(scroll.mock.calls.length).toBe(calls);
  });
});

describe('the game screen', () => {
  it('returns to the current player once a correction is taken back', async () => {
    const played = game(['Léa', 'Paul'], ['Léa', 800]);
    seed(applyCorrection(played, (g) => editTurn(g, g.actions[0].id, { points: 900 })));
    renderApp();
    const user = userEvent.setup();
    await user.click(button('Au tour de Paul'));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Léa' }));
    await user.click(button('Annuler'));
    await user.click(button('Valider'));
    expect(button('Au tour de Paul')).toBeInTheDocument();
  });

  it('shows no turn number for someone else’s view', async () => {
    seed(game(['Léa', 'Paul'], ['Léa', 800]));
    renderApp();
    const user = userEvent.setup();
    expect(screen.getByText('Tour 1')).toBeInTheDocument();
    await user.click(button('Au tour de Paul'));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Léa' }));
    expect(screen.queryByText(/^Tour \d/)).not.toBeInTheDocument();
  });
});

describe('wording', () => {
  it('does not offer to resume a finished game', () => {
    seed(won());
    render(<App />);
    expect(screen.queryByRole('button', { name: 'Reprendre la partie' })).not.toBeInTheDocument();
    expect(button('Voir la partie terminée')).toBeInTheDocument();
  });

  it('does not call an iPad an iPhone', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)');
    render(<App />);
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Installer l’application');
  });
});

describe('the home button', () => {
  it('leads back from the new game screen', async () => {
    render(<App />);
    const user = userEvent.setup();
    await user.click(button('Nouvelle partie'));
    await user.click(button('Accueil'));
    expect(button('Nouvelle partie')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });
});

describe('input limits', () => {
  it('keeps four characters in the room code, spaces aside', async () => {
    render(<App gateway={memoryServer().phone('me')} />);
    const user = userEvent.setup();
    await user.click(button('Rejoindre une partie'));
    const code = screen.getByRole('textbox', { name: 'Code de la partie' });
    await user.type(code, 'k7 qmzz');
    expect((code as HTMLInputElement).value.toUpperCase()).toBe('K7QM');
  });

  it('validates 0 for a player who has not opened, as a lost turn', async () => {
    seed(game(['Léa', 'Paul']));
    renderApp();
    const user = userEvent.setup();
    await user.click(button('Noter les points'));
    const dialog = within(screen.getByRole('dialog'));
    await user.type(dialog.getByRole('textbox'), '0');
    await user.click(dialog.getByRole('button', { name: 'Valider' }));
    expect(button('Au tour de Paul')).toBeInTheDocument();
  });

  it.each(['500', '700'])('does not validate %s for a player who has not opened', async (typed) => {
    seed(game(['Léa', 'Paul']));
    renderApp();
    const user = userEvent.setup();
    await user.click(button('Noter les points'));
    const dialog = within(screen.getByRole('dialog'));
    await user.type(dialog.getByRole('textbox'), typed);
    expect(dialog.getByRole('button', { name: 'Valider' })).toBeDisabled();
    expect(dialog.getByRole('status')).toHaveTextContent('Il faut au moins 750 pour ouvrir');
  });

  it('validates less than the opening score once the player has opened', async () => {
    seed(game(['Léa', 'Paul'], ['Léa', 800], ['Paul', 0]));
    renderApp();
    const user = userEvent.setup();
    await user.click(button('Noter les points'));
    const dialog = within(screen.getByRole('dialog'));
    await user.type(dialog.getByRole('textbox'), '100');
    expect(dialog.getByRole('button', { name: 'Valider' })).toBeEnabled();
  });
});
