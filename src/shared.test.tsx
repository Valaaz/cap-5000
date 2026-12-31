import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { memoryServer } from './data/memoryGateway';
import { act as play, backToLobby, close as closeRoom, join, launch, newRoom, type Change, type Room } from './data/room';
import { emptyStore, saveStore, type Store } from './data/storage';
import { replay } from './domain/replay';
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

/** The Android "back" button: the only way out of the waiting room besides quitting. */
const back = async () => {
  const later = () => act(() => new Promise<void>((done) => setTimeout(done, 30)));
  await later();
  act(() => history.back());
  await later();
};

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

describe('playing on several phones', () => {
  /** A room launched by the other phone, the app being Léa's, second to play. */
  async function asPlayer() {
    const phone = phones();
    await phone.other.create('K7QM', newRoom('other', 'Tom', settings));
    await phone.user.click(button('Rejoindre une partie'));
    await phone.user.type(screen.getByRole('textbox', { name: 'Code de la partie' }), 'K7QM');
    await phone.user.type(screen.getByRole('textbox', { name: 'Ton pseudo' }), 'Léa');
    await phone.user.click(button('Rejoindre'));
    await tick();
    await act(async () => { await phone.other.transact('K7QM', launch()); });
    const host = async (change: Change) => { await act(async () => { await phone.other.transact('K7QM', change); }); };
    const hostPlays = (points: number) =>
      host((room) => play('other', { type: 'turn', playerId: replay(room.game).currentPlayerId, points })(room));
    return { ...phone, host, hostPlays };
  }
  const note = async (user: ReturnType<typeof userEvent.setup>, points: string) => {
    await user.click(button('Noter les points'));
    await user.type(within(dialog()).getByRole('textbox'), points);
    await user.click(within(dialog()).getByRole('button', { name: 'Valider' }));
    await tick();
  };
  const absent = (name: string | RegExp) => expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();

  it('shows a player their own figures, and buttons only on their turn', async () => {
    const { user, hostPlays } = await asPlayer();
    expect(screen.getByText('Au tour de Tom')).toBeInTheDocument();
    // Not opened yet: the opening score, as on one phone.
    expect(screen.getByText('750 minimum pour ouvrir')).toBeInTheDocument();
    absent('Noter les points');
    absent(/Annuler/);
    await hostPlays(800);
    expect(screen.getByText('C’est à toi de jouer !')).toBeInTheDocument();
    expect(button('Tour perdu')).toBeEnabled();
    expect(button('Mettre à 0')).toBeEnabled();
    await note(user, '900');
    expect(screen.getByText('900')).toBeInTheDocument();
    expect(screen.getByText('encore 4100 pour atteindre 5000', { exact: false })).toBeInTheDocument();
    absent('Noter les points');
    expect(button('Annuler mon tour (+900)')).toBeInTheDocument();
    await hostPlays(1000);
    await hostPlays(600);
    absent(/Annuler mon tour/);
  });

  it('lets a player take back their turn', async () => {
    const { user, hostPlays } = await asPlayer();
    await hostPlays(800);
    await note(user, '900');
    await user.click(button('Annuler mon tour (+900)'));
    await user.click(within(dialog()).getByRole('button', { name: 'Valider' }));
    await tick();
    expect(button('Noter les points')).toBeInTheDocument();
  });

  it('gives a player a table to read, and no way to manage the game', async () => {
    const { user, hostPlays } = await asPlayer();
    await hostPlays(800);
    await user.click(button('Classement'));
    await user.click(button('Réglages'));
    absent('Terminer et nouvelle partie');
    absent(/Retirer/);
    await user.click(within(dialog()).getByRole('button', { name: 'Fermer' }));
    await user.click(button('Voir le tableau détaillé'));
    absent(/Corriger/);
  });

  it('leaves the end of the game to the host, who starts the next one for everyone', async () => {
    const { hostPlays, host } = await asPlayer();
    await hostPlays(5000);
    await hostPlays(0);
    expect(dialog()).toHaveAccessibleName('Tom gagne !');
    expect(within(dialog()).queryByRole('button', { name: 'Nouvelle partie' })).not.toBeInTheDocument();
    await host(backToLobby());
    expect(screen.getByText(/Tu es dans la partie/)).toBeInTheDocument();
    expect(saved().archive).toHaveLength(1);
    await host(closeRoom());
    expect(screen.getByText('La partie est terminée.')).toBeInTheDocument();
  });

  it('closes a score panel when the game it was for is gone', async () => {
    const { user, host, hostPlays } = await asPlayer();
    await hostPlays(800);
    await user.click(button('Noter les points'));
    await host(backToLobby());
    await host(launch());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('stops writing without network, and says so', async () => {
    const { server, hostPlays } = await asPlayer();
    await hostPlays(800);
    await act(async () => server.setOnline('me', false));
    expect(screen.getByRole('alert')).toHaveTextContent('Pas de réseau');
    absent('Noter les points');
  });

  it('tells a removed player', async () => {
    const { host } = await asPlayer();
    await host((room) => play('other', { type: 'removePlayer', playerId: room.members.me })(room));
    expect(screen.getByText('L’hôte t’a retiré de la partie.')).toBeInTheDocument();
    absent('Noter les points');
  });
});

it('deletes the rooms this phone created more than 30 days ago', async () => {
  const server = memoryServer();
  const gateway = server.phone('me');
  await gateway.create('AAAA', newRoom('me', 'Tom', settings));
  await gateway.create('BBBB', newRoom('me', 'Tom', settings));
  const day = 24 * 3_600_000;
  saveStore(localStorage, {
    ...emptyStore(),
    hosted: [{ code: 'AAAA', createdAt: Date.now() - 31 * day }, { code: 'BBBB', createdAt: Date.now() - day }],
  });
  render(<App gateway={gateway} />);
  await tick();
  expect(await gateway.transact('AAAA', (r) => r)).toBe('closed');
  expect(await gateway.transact('BBBB', (r) => r)).toBe('ok');
  expect(saved().hosted).toMatchObject([{ code: 'BBBB' }]);
});

it('gives the host buttons only for their own turn and for players without a phone', async () => {
  const { other, user } = phones();
  const code = await create(user);
  await act(async () => { await other.transact(code, join('other', 'Léa')); });
  await user.click(button('Ajouter un joueur sans téléphone'));
  await user.type(within(dialog()).getByRole('textbox'), 'Mamie');
  await user.click(within(dialog()).getByRole('button', { name: 'Ajouter' }));
  await user.click(button('Lancer la partie'));
  await user.click(within(dialog()).getByRole('button', { name: 'Lancer' }));
  const absent = (name: string | RegExp) => expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
  const lose = async () => {
    await user.click(button('Tour perdu'));
    await user.click(button('Valider'));
    await tick();
  };

  await lose(); // Tom, the host
  expect(screen.getByText('Léa note son score.')).toBeInTheDocument();
  absent('Noter les points');
  absent('Tour perdu');
  absent('Mettre à 0');
  expect(button('Annuler')).toBeInTheDocument(); // their own last entry
  let leaId = '';
  await act(async () => { await other.transact(code, (r) => { leaId = r.members.other; return r; }); });
  await act(async () => { await other.transact(code, play('other', { type: 'turn', playerId: leaId, points: 800 })); });
  expect(button('Noter les points')).toBeEnabled(); // Mamie has no phone
  absent('Annuler'); // Léa's entry: the table is there to correct it
});

describe('the host already has a room', () => {
  async function hosting() {
    const phone = phones();
    const code = await create(phone.user);
    await act(async () => { await phone.other.transact(code, join('other', 'Léa')); });
    const room = async () => {
      let found!: Room;
      await act(async () => { await phone.other.transact(code, (r) => (found = r)); });
      return found;
    };
    const launchGame = async () => {
      await phone.user.click(button('Lancer la partie'));
      await phone.user.click(within(dialog()).getByRole('button', { name: 'Lancer' }));
    };
    return { ...phone, code, room, launchGame };
  }

  it.each(['Nouvelle partie', 'Partie partagée'])('brings everyone back to it from "%s"', async (entry) => {
    const { user, code, room, launchGame } = await hosting();
    await launchGame();
    await user.click(button('Accueil'));
    await user.click(button(entry));
    expect(dialog()).toHaveAccessibleName('Terminer la partie en cours ?');
    await user.click(within(dialog()).getByRole('button', { name: 'Valider' }));
    await tick();
    expect(saved().room!.code).toBe(code);
    expect(await room()).toMatchObject({ status: 'lobby', members: { other: expect.any(String) } });
    expect(button('Lancer la partie')).toBeInTheDocument();
  });

  it('just shows the waiting room when no game is running', async () => {
    const { user, code } = await hosting();
    expect(screen.queryByRole('button', { name: 'Accueil' })).not.toBeInTheDocument();
    await back();
    await user.click(button('Nouvelle partie'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText(code)).toBeInTheDocument();
  });
});

it('tells a player who reset them, until they play again', async () => {
  const { other, user } = phones();
  await other.create('K7QM', newRoom('other', 'Tom', settings));
  await user.click(button('Rejoindre une partie'));
  await user.type(screen.getByRole('textbox', { name: 'Code de la partie' }), 'K7QM');
  await user.type(screen.getByRole('textbox', { name: 'Ton pseudo' }), 'Léa');
  await user.click(button('Rejoindre'));
  await tick();
  const host = async (change: Change) => { await act(async () => { await other.transact('K7QM', change); }); };
  const plays = (points: number) =>
    host((r) => play('other', { type: 'turn', playerId: replay(r.game).currentPlayerId, points })(r));
  await host(launch());
  await plays(800);
  await plays(900); // Léa
  expect(screen.queryByText(/mis à 0 par/)).not.toBeInTheDocument();
  await plays(100); // Tom lands on 900
  expect(screen.getByText('Tu as été mis à 0 par Tom.')).toBeInTheDocument();
  await plays(0);
  expect(screen.queryByText(/mis à 0 par/)).not.toBeInTheDocument();
});
