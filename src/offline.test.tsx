// Without network, the shared mode says so instead of doing nothing.
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import type { Gateway } from './data/gateway';
import { memoryServer } from './data/memoryGateway';
import { newRoom } from './data/room';

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const tick = () => act(async () => {});
const network = (online: boolean) => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
  act(() => { window.dispatchEvent(new Event(online ? 'online' : 'offline')); });
};
/** A network that is there, but never answers. */
const silent = (gateway: Gateway): Gateway => ({ ...gateway, create: () => new Promise(() => {}) });
const typeName = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(button('Partie partagée'));
  await user.type(screen.getByRole('textbox', { name: 'Ton pseudo' }), 'Tom');
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('without network', () => {
  it('closes the shared mode on the home menu, and opens it again', () => {
    render(<App gateway={memoryServer().phone('me')} />);
    network(false);
    expect(button('Partie partagée')).toBeDisabled();
    expect(button('Rejoindre une partie')).toBeDisabled();
    expect(screen.getByText(/Pas de réseau/)).toBeInTheDocument();
    expect(button('Nouvelle partie')).toBeEnabled();
    network(true);
    expect(button('Partie partagée')).toBeEnabled();
    expect(screen.queryByText(/Pas de réseau/)).not.toBeInTheDocument();
  });

  it('says so on a form already open, and does not send it', async () => {
    render(<App gateway={memoryServer().phone('me')} />);
    const user = userEvent.setup();
    await typeName(user);
    network(false);
    expect(button('Créer la partie')).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('Pas de réseau');
  });

  it('says so while a room is still loading', async () => {
    const server = memoryServer();
    await server.phone('me').create('K7QM', newRoom('me', 'Tom', { target: 5000, opening: 750 }));
    const gateway = { ...server.phone('me'), watch: () => () => {} };
    render(<App gateway={gateway} />);
    const user = userEvent.setup();
    await user.click(button('Partie partagée'));
    await user.type(screen.getByRole('textbox', { name: 'Ton pseudo' }), 'Tom');
    await user.click(button('Créer la partie'));
    await tick();
    network(false);
    expect(within(screen.getByRole('main')).getByText(/Pas de réseau/)).toBeInTheDocument();
  });
});

describe('a server that does not answer', () => {
  it('shows that it is trying, then gives up with a message', async () => {
    render(<App gateway={silent(memoryServer().phone('me'))} />);
    const user = userEvent.setup();
    await typeName(user);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await act(async () => { button('Créer la partie').click(); });
    expect(button('Connexion…')).toBeDisabled();
    await act(() => vi.advanceTimersByTimeAsync(11_000));
    expect(screen.getByRole('status')).toHaveTextContent('Pas de réseau');
    expect(button('Créer la partie')).toBeEnabled();
  });

  it('closes a room that was created after giving up', async () => {
    const server = memoryServer();
    const real = server.phone('me');
    let answer = () => {};
    let created = '';
    const slow: Gateway = {
      ...real,
      create: (code, room) => new Promise((done) => {
        created = code;
        answer = () => void real.create(code, room).then(done);
      }),
    };
    render(<App gateway={slow} />);
    const user = userEvent.setup();
    await typeName(user);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await act(async () => { button('Créer la partie').click(); });
    await act(() => vi.advanceTimersByTimeAsync(11_000));
    await act(async () => { answer(); });
    await tick();
    let status = '';
    real.watch(created, (room) => { status = room?.status ?? ''; })();
    expect(status).toBe('closed');
  });
});
