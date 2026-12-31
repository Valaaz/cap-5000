import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { memoryServer } from './data/memoryGateway';
import { join, launch, newRoom } from './data/room';
import { emptyStore, saveStore, type Store } from './data/storage';
import { game } from './domain/test-helpers';

const settings = { target: 5000, opening: 750 };
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const dialog = () => screen.getByRole('dialog');
const saved = () => JSON.parse(localStorage.getItem('cap5000') ?? '{}') as Store;
const tick = () => act(async () => {});
const players = () => screen.getAllByRole('listitem').map((li) => li.textContent);

/** The app on one phone, and another phone to drive by hand. */
function phones(me = 'me') {
  const server = memoryServer();
  const open = () => render(<App gateway={server.phone(me)} />);
  open();
  return { server, open, other: server.phone('other'), user: userEvent.setup() };
}

async function create(user: ReturnType<typeof userEvent.setup>) {
  await user.click(button('Partie partagée'));
  await user.type(screen.getByRole('textbox', { name: 'Ton pseudo' }), 'Tom');
  await user.click(button('Créer la partie'));
  await tick();
  return saved().room!.code;
}

describe('the home menu', () => {
  it('offers the shared mode only when rooms are available', () => {
    render(<App />);
    expect(screen.queryByRole('button', { name: 'Partie partagée' })).not.toBeInTheDocument();
    cleanup();
    phones();
    expect(button('Partie partagée')).toBeInTheDocument();
    expect(button('Rejoindre une partie')).toBeInTheDocument();
  });
});

describe('the host', () => {
  it('waits for the others, adds someone without a phone, and starts', async () => {
    const { other, user } = phones();
    const code = await create(user);
    expect(screen.getByText(code)).toBeInTheDocument();
    expect(button('Lancer la partie')).toBeDisabled();
    await act(async () => { await other.transact(code, join('other', 'Léa')); });
    await user.click(button('Ajouter un joueur sans téléphone'));
    await user.type(within(dialog()).getByRole('textbox'), 'Léa');
    expect(within(dialog()).getByRole('button', { name: 'Ajouter' })).toBeDisabled();
    await user.clear(within(dialog()).getByRole('textbox'));
    await user.type(within(dialog()).getByRole('textbox'), 'Mamie');
    await user.click(within(dialog()).getByRole('button', { name: 'Ajouter' }));
    expect(players()).toEqual([
      expect.stringContaining('Tomhôte'),
      expect.stringContaining('Léaconnecté'),
      expect.stringContaining('Mamiesans téléphone'),
    ]);
    fireEvent.keyDown(button(/Déplacer Mamie/), { key: 'ArrowUp' });
    await tick();
    expect(players()[1]).toContain('Mamie');
    await user.click(button(/Score à atteindre/));
    await user.click(within(dialog()).getByRole('button', { name: '3000' }));
    await user.click(within(dialog()).getByRole('button', { name: 'Valider' }));
    expect(button(/Score à atteindre/)).toHaveTextContent('3000');
    await user.click(button('Lancer la partie'));
    expect(dialog()).toHaveAccessibleName('Lancer la partie avec 3 joueurs ?');
    await user.click(within(dialog()).getByRole('button', { name: 'Lancer' }));
    expect(button('Au tour de Tom')).toBeInTheDocument();
    expect(await other.transact(code, join('late', 'Zoé'))).toBe('started');
  });

  it('closes the room after being asked', async () => {
    const { user } = phones();
    await create(user);
    await user.click(button('Quitter'));
    await user.click(within(dialog()).getByRole('button', { name: 'Valider' }));
    expect(saved().room).toBeUndefined();
    expect(button('Partie partagée')).toBeInTheDocument();
  });

  it('is asked before a running local game is ended', async () => {
    saveStore(localStorage, { ...emptyStore(), current: { ...game(['A', 'B'], ['A', 800]), updatedAt: Date.now() } });
    const { user } = phones();
    await user.click(button('Partie partagée'));
    await user.type(screen.getByRole('textbox', { name: 'Ton pseudo' }), 'Tom');
    await user.click(button('Créer la partie'));
    expect(dialog()).toHaveAccessibleName('Terminer la partie en cours ?');
    await user.click(within(dialog()).getByRole('button', { name: 'Valider' }));
    expect(saved().current).toBeNull();
    expect(saved().archive).toHaveLength(1);
  });
});

describe('a player', () => {
  async function room() {
    const phone = phones();
    await phone.other.create('K7QM', newRoom('other', 'Tom', settings));
    await phone.user.click(button('Rejoindre une partie'));
    return phone;
  }
  const fill = async (user: ReturnType<typeof userEvent.setup>, code: string, name: string) => {
    await user.clear(screen.getByRole('textbox', { name: 'Code de la partie' }));
    await user.type(screen.getByRole('textbox', { name: 'Code de la partie' }), code);
    await user.clear(screen.getByRole('textbox', { name: 'Ton pseudo' }));
    await user.type(screen.getByRole('textbox', { name: 'Ton pseudo' }), name);
    await user.click(button('Rejoindre'));
    await tick();
  };

  it('is told why they cannot join', async () => {
    const { user } = await room();
    await fill(user, 'abc', 'Léa');
    expect(screen.getByRole('status')).toHaveTextContent('Le code a 4 caractères');
    await fill(user, 'ZZZZ', 'Léa');
    expect(screen.getByRole('status')).toHaveTextContent('Aucune partie avec ce code');
    await fill(user, 'k7qm', 'tom');
    expect(screen.getByRole('status')).toHaveTextContent('Ce pseudo est déjà pris');
    expect(saved().room).toBeUndefined();
  });

  it('waits in the room, comes back to it, and can leave', async () => {
    const { user, open } = await room();
    await fill(user, 'k7qm', 'Léa');
    expect(screen.getByText(/Tu es dans la partie/)).toHaveTextContent('Léa');
    expect(players()).toEqual(['Tom', 'Léa (toi)']);
    cleanup();
    open();
    await user.click(button('Reprendre la partie'));
    await tick();
    expect(players()).toEqual(['Tom', 'Léa (toi)']);
    await user.click(button('Quitter'));
    await user.click(within(dialog()).getByRole('button', { name: 'Valider' }));
    expect(saved().room).toBeUndefined();
  });

  it('sees the game start', async () => {
    const { user, other } = await room();
    await fill(user, 'K7QM', 'Léa');
    await act(async () => { await other.transact('K7QM', launch()); });
    expect(screen.getByRole('button', { name: 'Classement' })).toBeInTheDocument();
  });
});
