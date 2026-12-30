import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from './test-app';
import { emptyStore, saveStore } from './data/storage';
import { diff, deleteAction, editTurn } from './domain/edit';
import { replay } from './domain/replay';
import { game } from './domain/test-helpers';
import type { Game } from './domain/types';

const changes = (before: Game, after: Game) => diff(replay(before), replay(after));
const saved = () => (JSON.parse(localStorage.getItem('cap5000')!).current as Game).actions;
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const dialog = () => screen.getByRole('dialog');
type User = ReturnType<typeof userEvent.setup>;

const open = async (current: Game) => {
  saveStore(localStorage, { ...emptyStore(), current: { ...current, updatedAt: Date.now() } });
  renderApp();
  return userEvent.setup();
};
const toTable = async (user: User) => {
  await user.click(button('Classement'));
  await user.click(button('Voir le tableau détaillé'));
};
const correct = async (user: User, cell: string, value: string) => {
  await user.click(button(`Corriger : ${cell}`));
  await user.type(within(dialog()).getByRole('textbox'), value);
  await user.click(button('Voir ce qui change'));
  await user.click(button('Valider la correction'));
};
const toGame = async (user: User) => {
  await user.click(button('Retour'));
  await screen.findByRole('button', { name: 'Voir le tableau détaillé' });
  await user.click(button('Retour'));
  await screen.findByRole('button', { name: 'Classement' });
};

const early = () => game(['A', 'B'], ['A', 800], ['B', 900], { add: 'C' }, ['C', 1000], ['A', 200]);

describe('after a wrong correction', () => {
  it('can be corrected back even when a player had dropped out of the game', async () => {
    const user = await open(early());
    await toTable(user);
    await correct(user, 'tour 1 de A', '5000');
    await correct(user, 'tour 1 de A', '800');
    expect(saved()[0]).toMatchObject({ points: 800 });
  });

  it('is what Annuler undoes, without destroying the turns that no longer count', async () => {
    const before = game(['A', 'B'], ['A', 800], ['B', 900], ['A', 200], ['B', 100], ['A', 300]);
    const user = await open(before);
    await toTable(user);
    await correct(user, 'tour 1 de A', '5000');
    await toGame(user);
    await user.click(button('Annuler le dernier tour'));
    await user.click(button('Valider'));
    expect(saved()).toHaveLength(5);
    expect(saved()[0]).toMatchObject({ points: 800 });
  });

  it('can be undone when it removed the only turn', async () => {
    const user = await open(game(['A', 'B'], ['A', 800]));
    await toTable(user);
    await user.click(button('Corriger : tour 1 de A'));
    await user.click(button('Supprimer ce tour'));
    await user.click(button('Valider la correction'));
    await toGame(user);
    await user.click(button('Annuler'));
    await user.click(button('Valider'));
    expect(saved()).toHaveLength(1);
  });
});

describe('who a turn can be given to', () => {
  const chips = () => within(dialog()).queryAllByRole('button', { pressed: false }).map((b) => b.textContent);

  it('leaves out a player who had not joined yet', async () => {
    const user = await open(game(['A', 'B'], ['A', 800], ['B', 900], { add: 'C' }, ['A', 100]));
    await toTable(user);
    await user.click(button('Corriger : tour 1 de B'));
    expect(chips()).toEqual(['A']);
  });

  it('offers a player who has left since', async () => {
    const user = await open(game(['A', 'B', 'C'], ['A', 800], ['B', 900], ['C', 750], { remove: 'C' }));
    await toTable(user);
    await user.click(button('Corriger : tour 1 de B'));
    expect(chips()).toEqual(['A', 'C']);
  });
});

describe('what the preview says', () => {
  it('reports lost opening', () => {
    const before = game(['A', 'B'], ['A', 800], ['B', 800]);
    expect(changes(before, deleteAction(before, 'a0')).opening).toEqual([{ playerId: 'A', opened: false }]);
  });

  it('reports whose turn it becomes', () => {
    const before = game(['A', 'B'], ['A', 0], ['B', 0], ['A', 0]);
    expect(changes(before, deleteAction(before, 'a2')).turn).toBe('A');
  });

  it('reports who still has to play in the zombie round', () => {
    const before = game(['A', 'B', 'C'], ['A', 800], ['B', 0], ['C', 0], ['A', 4200], ['B', 0]);
    expect(changes(before, deleteAction(before, 'a4')).zombie).toEqual({ holderId: 'A', pending: ['B', 'C'] });
  });

  it('reports a manual reset that still applies', () => {
    const before = game(['A', 'B'], ['A', 800], ['B', 900], { reset: 'A' });
    expect(changes(before, editTurn(before, 'a0', { points: 1000 })).keptResets).toEqual([{ playerId: 'A', turn: 1 }]);
  });

  it('reports a player who drops out of the game', () => {
    expect(changes(early(), editTurn(early(), 'a0', { points: 5000 })).gone).toEqual(['C']);
  });

  it('numbers a turn as the table on screen does', () => {
    const before = game(['A', 'B'], ['A', 800], ['B', 900], ['A', 200], ['B', 100]);
    expect(changes(before, deleteAction(before, 'a0')).newLost).toEqual([{ playerId: 'A', turn: 2 }]);
  });
});
