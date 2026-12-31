// Defects found by the review of the shared mode.
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';
import type { Gateway, Outcome } from './data/gateway';
import { memoryServer } from './data/memoryGateway';
import { onlineGateway } from './data/onlineGateway';
import { act as play, backToLobby, join, launch, newRoom, parseCode, type Change, type Room } from './data/room';
import { emptyStore, saveStore, type Store } from './data/storage';
import { replay } from './domain/replay';
import { rights } from './domain/rights';
import { game } from './domain/test-helpers';

vi.mock('./data/firebaseGateway', () => ({
  firebaseGateway: vi.fn()
    .mockImplementationOnce(() => { throw new Error('chunk not loaded'); })
    .mockReturnValue({ signIn: async () => 'me' }),
}));

const settings = { target: 5000, opening: 750 };
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const dialog = () => screen.getByRole('dialog');
const saved = () => JSON.parse(localStorage.getItem('cap5000') ?? '{}') as Store;
const tick = () => act(async () => {});
const sleep = () => act(() => new Promise<void>((done) => setTimeout(done, 600)));

type User = ReturnType<typeof userEvent.setup>;
const join_ = async (user: User, code: string, name: string) => {
  await user.click(button('Rejoindre une partie'));
  await user.type(screen.getByRole('textbox', { name: 'Code de la partie' }), code);
  await user.type(screen.getByRole('textbox', { name: 'Ton pseudo' }), name);
  await user.click(button('Rejoindre'));
  await tick();
};

/** The app is Léa, second to play, in a launched room held by another phone. */
async function asPlayer(wrap: (g: Gateway) => Gateway = (g) => g) {
  const server = memoryServer();
  const other = server.phone('other');
  const gateway = wrap(server.phone('me'));
  const user = userEvent.setup();
  render(<App gateway={gateway} />);
  await other.create('K7QM', newRoom('other', 'Tom', settings));
  await join_(user, 'K7QM', 'Léa');
  const host = async (change: Change) => { await act(async () => { await other.transact('K7QM', change); }); };
  await host(launch());
  const read = () => {
    let room!: Room;
    void other.transact('K7QM', (r) => (room = r));
    return room;
  };
  const hostPlays = (points: number) =>
    host((r) => play('other', { type: 'turn', playerId: replay(r.game).currentPlayerId, points })(r));
  return { server, other, user, host, hostPlays, read };
}

/** A gateway whose writes wait until the test answers them. */
function held() {
  const waiting: ((outcome?: Outcome) => Promise<void>)[] = [];
  let holding = false;
  const wrap = (real: Gateway): Gateway => ({
    ...real,
    transact: (code, change) => {
      if (!holding) return real.transact(code, change);
      return new Promise((done) => {
        waiting.push(async (outcome) => done(outcome ?? (await real.transact(code, change))));
      });
    },
  });
  return { wrap, waiting, hold: () => { holding = true; } };
}

const loseTurn = async (user: User) => {
  await user.click(button('Tour perdu'));
  await user.click(button('Valider'));
};
const openScore = async (user: User, points: string) => {
  await user.click(button('Noter les points'));
  await user.type(within(dialog()).getByRole('textbox'), points);
};

describe('a panel left open while the game moves on', () => {
  it('closes, and nothing goes to the next player', async () => {
    const { user, hostPlays, read } = await asPlayer();
    await hostPlays(800);
    await openScore(user, '900');
    await hostPlays(900);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('La partie a avancé');
    await hostPlays(1000);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(read().game.actions).toHaveLength(3);
  });
});

describe('a slow or failed write', () => {
  it('is announced, and a second tap is ignored', async () => {
    const slow = held();
    const { user, hostPlays, read } = await asPlayer(slow.wrap);
    await hostPlays(800);
    slow.hold();
    await loseTurn(user);
    expect(screen.getByRole('status')).toHaveTextContent('Envoi');
    await sleep();
    expect(button('Tour perdu')).toBeDisabled();
    await act(() => slow.waiting[0]());
    await tick();
    expect(slow.waiting).toHaveLength(1);
    expect(read().game.actions).toHaveLength(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says that nothing was noted', async () => {
    const slow = held();
    const { user, hostPlays } = await asPlayer(slow.wrap);
    await hostPlays(800);
    slow.hold();
    await loseTurn(user);
    await act(() => slow.waiting[0]('offline'));
    expect(screen.getByRole('alert')).toHaveTextContent('rien n’a été noté');
  });

  it('keeps this phone’s writes in order', async () => {
    const slow = held();
    const user = userEvent.setup();
    const server = memoryServer();
    render(<App gateway={slow.wrap(server.phone('me'))} />);
    await user.click(button('Partie partagée'));
    await user.type(screen.getByRole('textbox', { name: 'Ton pseudo' }), 'Tom');
    await user.click(button('Créer la partie'));
    await tick();
    slow.hold();
    for (const name of ['Léa', 'Paul']) {
      await user.click(button('Ajouter un joueur sans téléphone'));
      await user.type(within(dialog()).getByRole('textbox'), name);
      await user.click(within(dialog()).getByRole('button', { name: 'Ajouter' }));
    }
    expect(slow.waiting).toHaveLength(1);
    await act(() => slow.waiting[0]());
    await tick();
    expect(slow.waiting).toHaveLength(2);
  });
});

/** The Android "back" button: the only way out of the waiting room besides quitting. */
const back = async () => {
  const later = () => act(() => new Promise<void>((done) => setTimeout(done, 30)));
  await later();
  act(() => history.back());
  await later();
};

describe('navigation in a room', () => {
  it('resumes into the room from the setup screen', async () => {
    const { user, host } = await asPlayer();
    await user.click(button('Accueil'));
    await user.click(button('Nouvelle partie'));
    await user.click(button('Reprendre la partie'));
    await host(backToLobby());
    expect(screen.getByText(/Tu es dans la partie/)).toBeInTheDocument();
  });

  it('asks before joining another room ends the current game', async () => {
    const { user, other, read } = await asPlayer();
    await other.create('AAAA', newRoom('other', 'Zoé', settings));
    await user.click(button('Accueil'));
    await join_(user, 'AAAA', 'Léa');
    expect(dialog()).toHaveAccessibleName('Terminer la partie en cours ?');
    expect(saved().room!.code).toBe('K7QM');
    await user.click(within(dialog()).getByRole('button', { name: 'Valider' }));
    await tick();
    expect(saved().room!.code).toBe('AAAA');
    expect(read().members.me).toBeUndefined();
  });

  it('lets a player quit during the game', async () => {
    const { user, read } = await asPlayer();
    await user.click(button('Classement'));
    await user.click(button('Réglages'));
    await user.click(button('Quitter'));
    await user.click(within(dialog()).getByRole('button', { name: 'Valider' }));
    await tick();
    expect(saved().room).toBeUndefined();
    expect(read().members.me).toBeUndefined();
    expect(button('Rejoindre une partie')).toBeInTheDocument();
  });
});

describe('opening the app without a connection', () => {
  it('shows the last known game, read only, and connects when the network is back', async () => {
    const server = memoryServer();
    const room = newRoom('me', 'Tom', settings);
    const seen = game(['Tom', 'Léa'], ['Tom', 800]);
    await server.phone('me').create('K7QM', { ...room, status: 'playing', game: seen });
    saveStore(localStorage, { ...emptyStore(), room: { code: 'K7QM', seen } });
    let down = true;
    const real = server.phone('me');
    render(<App gateway={{ ...real, signIn: () => (down ? Promise.reject(new Error('down')) : real.signIn()) }} />);
    const user = userEvent.setup();
    await user.click(button('Reprendre la partie'));
    expect(screen.getByRole('alert')).toHaveTextContent('Dernier état connu');
    expect(button('Noter les points')).toBeDisabled();
    expect(screen.getByText('Au tour de', { exact: false })).toHaveTextContent('Léa');
    down = false;
    await act(async () => { window.dispatchEvent(new Event('online')); });
    expect(button('Noter les points')).toBeEnabled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('tries to load Firebase again after a failure', async () => {
    const gateway = onlineGateway({ VITE_FIREBASE_PROJECT_ID: 'p' } as unknown as ImportMetaEnv)!;
    await expect(gateway.signIn()).rejects.toThrow();
    await expect(gateway.signIn()).resolves.toBe('me');
  });
});

describe('small rules', () => {
  it('keeps the last word to the host after a correction', () => {
    const played = game(['A', 'B'], ['A', 800]);
    const mine = { ...played, actions: played.actions.map((a) => ({ ...a, author: 'A' })) };
    const seat = { role: 'player' as const, playerId: 'A' };
    expect(rights(mine, replay(mine), seat).undo).toBe(true);
    const corrected = { ...mine, corrections: [mine.actions] };
    expect(rights(corrected, replay(corrected), seat).undo).toBe(false);
  });

  it('accepts a code typed with a space', () => {
    expect(parseCode(' k7 qm ')).toBe('K7QM');
  });
});


describe('a room that cannot be opened', () => {
  it.each([
    ['auth/admin-restricted-operation', 'Connexion impossible (auth/admin-restricted-operation).'],
    ['permission-denied', 'Connexion impossible (permission-denied).'],
    ['auth/network-request-failed', 'Pas de réseau.'],
    ['unavailable', 'Pas de réseau.'],
  ])('tells %s apart from a missing network', async (code, message) => {
    const gateway = { ...memoryServer().phone('me'), signIn: () => Promise.reject(Object.assign(new Error(), { code })) };
    const user = userEvent.setup();
    render(<App gateway={gateway} />);
    await user.click(button('Partie partagée'));
    await user.type(screen.getByRole('textbox', { name: 'Ton pseudo' }), 'Tom');
    await user.click(button('Créer la partie'));
    expect(screen.getByRole('status')).toHaveTextContent(message);
  });
});

describe('the host starts another game in the room', () => {
  const places: [string, (string | RegExp)[]][] = [
    ['the leaderboard', ['Classement']],
    ['the table', ['Classement', 'Voir le tableau détaillé']],
    ['the home menu', ['Accueil']],
    ['the past games', ['Accueil', 'Parties passées']],
  ];
  it.each(places)('brings a player back to play from %s', async (_, path) => {
    const { user, host, hostPlays } = await asPlayer();
    await hostPlays(800);
    for (const name of path) await user.click(button(name));
    await host(backToLobby());
    expect(screen.getByText(/Tu es dans la partie/)).toBeInTheDocument();
    // They wander off again while everyone waits.
    if (path[0] === 'Accueil') await back();
    for (const name of path.slice(path[0] === 'Accueil' ? 1 : 0)) if (screen.queryByRole('button', { name })) await user.click(button(name));
    await host(launch());
    await hostPlays(900);
    expect(button('Noter les points')).toBeEnabled();
  });

  it('leaves them on the home menu when the app is just opened', async () => {
    const server = memoryServer();
    await server.phone('me').create('K7QM', { ...newRoom('me', 'Tom', settings), status: 'playing' });
    saveStore(localStorage, { ...emptyStore(), room: { code: 'K7QM' } });
    render(<App gateway={server.phone('me')} />);
    await tick();
    expect(button('Reprendre la partie')).toBeInTheDocument();
  });
});

describe('leftover defects of the first review', () => {
  const day = 24 * 3_600_000;
  const lobby = async (wrap: (g: Gateway) => Gateway = (g) => g) => {
    const server = memoryServer();
    const user = userEvent.setup();
    render(<App gateway={wrap(server.phone('me'))} />);
    await user.click(button('Partie partagée'));
    await user.type(screen.getByRole('textbox', { name: 'Ton pseudo' }), 'Tom');
    await user.click(button('Créer la partie'));
    await tick();
    return { server, user, other: server.phone('other'), code: saved().room!.code };
  };
  const peek = async (other: Gateway, code: string) => {
    let room: Room | undefined;
    await other.transact(code, (r) => (room = r));
    return room!;
  };

  it('never deletes the room this phone is still in', async () => {
    const server = memoryServer();
    const gateway = server.phone('me');
    await gateway.create('AAAA', newRoom('me', 'Tom', settings));
    saveStore(localStorage, {
      ...emptyStore(), room: { code: 'AAAA' }, hosted: [{ code: 'AAAA', createdAt: Date.now() - 31 * day }],
    });
    render(<App gateway={gateway} />);
    await tick();
    expect((await peek(gateway, 'AAAA'))?.hostId).toBe('me');
  });

  it('closes the room later when it was quit without network', async () => {
    const { server, user, other, code } = await lobby();
    await act(async () => server.setOnline('me', false));
    await user.click(button('Quitter'));
    await user.click(within(dialog()).getByRole('button', { name: 'Valider' }));
    await tick();
    expect((await peek(other, code)).status).toBe('lobby');
    await act(async () => {
      server.setOnline('me', true);
      window.dispatchEvent(new Event('online'));
    });
    await tick();
    expect((await peek(other, code)).status).toBe('closed');
    expect(saved().toQuit).toEqual([]);
  });

  it('drops the failure message after a few seconds', async () => {
    const slow = held();
    const { user, hostPlays } = await asPlayer(slow.wrap);
    await hostPlays(800);
    slow.hold();
    await loseTurn(user);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await act(() => slow.waiting[0]('offline'));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(7000));
    vi.useRealTimers();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('refuses a guest whose name was taken while being typed', async () => {
    const slow = held();
    const { user, other, code } = await lobby(slow.wrap);
    slow.hold();
    await user.click(button('Ajouter un joueur sans téléphone'));
    await user.type(within(dialog()).getByRole('textbox'), 'Léa');
    await user.click(within(dialog()).getByRole('button', { name: 'Ajouter' }));
    await act(async () => { await other.transact(code, join('other', 'Léa')); });
    await act(() => slow.waiting[0]());
    await tick();
    expect((await peek(other, code)).game.players).toHaveLength(2);
    expect(screen.getByRole('alert')).toHaveTextContent('Ce pseudo est déjà pris');
  });
});
