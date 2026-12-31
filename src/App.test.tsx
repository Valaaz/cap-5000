import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from './test-app';
import { emptyStore, saveStore } from './data/storage';
import { game } from './domain/test-helpers';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1';
const seed = () =>
  saveStore(localStorage, { ...emptyStore(), current: { ...game(['Léa', 'Paul']), updatedAt: Date.now() } });
const help = () => screen.queryByRole('dialog', { name: 'Installer l’application' });

afterEach(() => vi.restoreAllMocks());

describe('App', () => {
  it('keeps the game across a reload', async () => {
    seed();
    renderApp();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Tour perdu' }));
    await user.click(screen.getByRole('button', { name: 'Valider' }));
    cleanup();
    renderApp();
    expect(screen.getByRole('button', { name: 'Au tour de Paul' })).toBeInTheDocument();
  });

  it('explains installation on an iPhone, once', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE);
    renderApp();
    expect(help()).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Compris' }));
    cleanup();
    renderApp();
    expect(help()).not.toBeInTheDocument();
  });

  it('does not show the installation help elsewhere', () => {
    renderApp();
    expect(help()).not.toBeInTheDocument();
  });

  it('warns when the saved data was unreadable', () => {
    localStorage.setItem('cap5000', '{oops');
    renderApp();
    expect(screen.getByRole('alert')).toHaveTextContent('illisible');
  });

  it('lets the player go back to the running game from the setup screen', async () => {
    seed();
    renderApp();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Classement' }));
    await user.click(screen.getByRole('button', { name: 'Réglages' }));
    await user.click(screen.getByRole('button', { name: 'Terminer et nouvelle partie' }));
    await user.click(screen.getByRole('button', { name: 'Reprendre la partie' }));
    expect(screen.getByRole('button', { name: 'Au tour de Léa' })).toBeInTheDocument();
  });
});
