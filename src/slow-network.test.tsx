// A score must never vanish in silence on a poor network.
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import type { Gateway } from './data/gateway';
import { memoryServer } from './data/memoryGateway';
import { join, launch, newRoom } from './data/room';
import { emptyStore, saveStore } from './data/storage';

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const tick = () => act(async () => {});

/** The host's phone in a running game, on a network that answers when told to, or never. */
async function playing() {
  const server = memoryServer();
  const real = server.phone('me');
  await real.create('K7QM', newRoom('me', 'Tom', { target: 5000, opening: 750 }));
  await real.transact('K7QM', join('other', 'Léa'));
  await real.transact('K7QM', launch());
  const held: (() => void)[] = [];
  const slow: Gateway = {
    ...real,
    transact: (code, change) => new Promise((done) => { held.push(() => void real.transact(code, change).then(done)); }),
  };
  saveStore(localStorage, { ...emptyStore(), room: { code: 'K7QM' } });
  render(<App gateway={slow} />);
  await tick();
  const user = userEvent.setup();
  await user.click(button('Reprendre la partie'));
  await tick();
  return { user, answer: () => act(async () => { held.shift()!(); }) };
}

async function score(user: ReturnType<typeof userEvent.setup>, points: string) {
  await user.click(button('Noter les points'));
  await user.type(screen.getByRole('textbox'), points);
  await user.click(button('Valider'));
}

afterEach(() => vi.useRealTimers());

describe('a write on a slow network', () => {
  it('holds the next entry until it is answered', async () => {
    const { user, answer } = await playing();
    await score(user, '800');
    expect(button('Noter les points')).toBeDisabled();
    expect(button('Tour perdu')).toBeDisabled();
    await answer();
    expect(screen.getByText(/note son score/)).toBeInTheDocument();
  });

  it('gives up after ten seconds and asks to check', async () => {
    const { user } = await playing();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await user.click(button('Noter les points'));
    await act(async () => { screen.getByRole<HTMLInputElement>('textbox').focus(); });
    for (const digit of ['8', '0', '0']) await act(async () => { button(digit).click(); });
    await act(() => vi.advanceTimersByTimeAsync(600));
    await act(async () => { button('Valider').click(); });
    expect(screen.getByText('Envoi…')).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(10_500));
    expect(screen.queryByText('Envoi…')).not.toBeInTheDocument();
    expect(screen.getByText(/Le réseau ne répond pas/)).toBeInTheDocument();
    expect(button('Noter les points')).toBeEnabled();
  });
});
