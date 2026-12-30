import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyStore, saveStore, type Store } from './data/storage';
import { game } from './domain/test-helpers';
import type { Game } from './domain/types';
import { offerUpdate } from './state/update';
import { tapGuard } from './ui/components/tapGuard';
import { renderApp } from './test-app';

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const dialog = () => screen.getByRole('dialog');
const saved = () => JSON.parse(localStorage.getItem('cap5000')!) as Store;
const recent = (g: Game, id = 'now'): Game => ({ ...g, id, updatedAt: Date.now() });
const open = (store: Partial<Store>) => {
  saveStore(localStorage, { ...emptyStore(), ...store });
  renderApp();
  return userEvent.setup();
};
const running = () => recent(game(['Léa', 'Paul'], ['Léa', 800], ['Paul', 900]));

afterEach(() => offerUpdate(null));

describe('a double tap', () => {
  it('does not confirm an undo', async () => {
    tapGuard.ms = 500;
    const user = open({ current: running() });
    await user.dblClick(button('Annuler'));
    await user.click(button('Valider'));
    expect(saved().current!.actions).toHaveLength(2);
    expect(dialog()).toBeInTheDocument();
  });

  it('does not apply a correction whose preview was just shown', async () => {
    tapGuard.ms = 500;
    const user = open({ current: running() });
    await user.click(button('Classement'));
    await user.click(button('Voir le tableau détaillé'));
    await user.click(button('Corriger : tour 1 de Paul'));
    await user.type(within(dialog()).getByRole('textbox'), '950');
    await user.click(button('Voir ce qui change'));
    await user.click(button('Valider la correction'));
    expect(saved().current!.actions[1]).toMatchObject({ points: 900 });
  });
});

describe('an app update', () => {
  it('waits for the home menu before reloading', async () => {
    const apply = vi.fn();
    const user = open({ current: running() });
    act(() => offerUpdate(apply));
    expect(apply).not.toHaveBeenCalled();
    await user.click(button('Accueil'));
    expect(apply).toHaveBeenCalled();
  });
});

it('opens a past game at its top', async () => {
  const user = open({ archive: [recent(running(), 'old')] });
  await user.click(button('Parties passées'));
  document.documentElement.scrollTop = 500;
  await user.click(button(/Léa, Paul/));
  expect(document.documentElement.scrollTop).toBe(0);
});

it('asks before a shorter duration would erase games', async () => {
  const old = { ...running(), id: 'old', updatedAt: Date.now() - 60 * 24 * 3_600_000 };
  const user = open({ archive: [old] });
  await user.click(button('Parties passées'));
  await user.click(button('3 mois'));
  expect(saved().prefs.retentionMonths).toBe(3);
  await user.click(button('1 mois'));
  expect(dialog()).toHaveAccessibleName('Effacer 1 partie à la prochaine ouverture ?');
  expect(saved().prefs.retentionMonths).toBe(3);
  await user.click(button('Valider'));
  expect(saved().prefs.retentionMonths).toBe(1);
});

it('asks before a new game ends the running one', async () => {
  const user = open({ current: running() });
  await user.click(button('Accueil'));
  await user.click(button('Nouvelle partie'));
  await user.click(button('Commencer la partie'));
  expect(dialog()).toHaveAccessibleName('Terminer la partie en cours ?');
  expect(saved().archive).toHaveLength(0);
  await user.click(button('Valider'));
  expect(saved().archive).toHaveLength(1);
});

describe('the undo question', () => {
  it('says a turn was refused', async () => {
    const user = open({ current: recent(game(['Léa', 'Paul'], ['Léa', 300])) });
    await user.click(button('Annuler'));
    expect(dialog()).toHaveAccessibleName('Annuler le tour de Léa (300, refusé) ?');
  });

  it('shows what undoing a correction changes', async () => {
    const corrected = { ...running(), corrections: [game(['Léa', 'Paul'], ['Léa', 800], ['Paul', 950]).actions] };
    const user = open({ current: corrected });
    await user.click(button('Annuler'));
    expect(dialog()).toHaveTextContent('Paul900 → 950');
  });
});

it('gives no more advice once the game is won', () => {
  open({ current: recent(game(['Léa', 'Paul'], ['Léa', 5000], ['Paul', 800])) });
  expect(screen.queryByText(/peut te mettre à 0|Aucune menace/)).not.toBeInTheDocument();
  expect(screen.queryByText(/pour atteindre/)).not.toBeInTheDocument();
});
