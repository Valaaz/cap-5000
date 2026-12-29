import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../../App';
import { emptyStore, saveStore } from '../../data/storage';
import { game } from '../../domain/test-helpers';
import type { Game } from '../../domain/types';

const open = async (current: Game) => {
  saveStore(localStorage, { ...emptyStore(), current: { ...current, updatedAt: Date.now() } });
  render(<App />);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Classement' }));
  await user.click(screen.getByRole('button', { name: 'Voir le tableau détaillé' }));
  return user;
};
const actions = () => (JSON.parse(localStorage.getItem('cap5000')!).current as Game).actions;
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const dialog = () => screen.getByRole('dialog');
const pick = (name: string) => within(dialog()).getByRole('button', { name });
type User = Awaited<ReturnType<typeof open>>;
const type = async (user: User, value: string) => {
  await user.clear(within(dialog()).getByRole('textbox'));
  await user.type(within(dialog()).getByRole('textbox'), value);
};
const example = () => game(['Léa', 'Paul'], ['Paul', 800], ['Léa', 800]);

describe('correcting a turn from the table', () => {
  it('shows what changes before saving', async () => {
    const user = await open(example());
    await user.click(button('Corriger : tour 1 de Léa'));
    await type(user, '900');
    await user.click(button('Voir ce qui change'));
    expect(dialog()).toHaveTextContent('Léa800 → 900');
    expect(dialog()).toHaveTextContent('Paul0 → 800');
    expect(dialog()).toHaveTextContent('Paul n’est plus remis à 0 au tour 1');
    expect(actions()[1]).toMatchObject({ points: 800 });
    await user.click(button('Valider la correction'));
    expect(actions()[1]).toMatchObject({ points: 900 });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the entry when coming back from the preview', async () => {
    const user = await open(example());
    await user.click(button('Corriger : tour 1 de Léa'));
    expect(button('Voir ce qui change')).toBeDisabled();
    await type(user, '900');
    await user.click(button('Voir ce qui change'));
    await user.click(button('Revenir'));
    expect(within(dialog()).getByRole('textbox')).toHaveValue('900');
  });

  it('replaces the old score with what is typed on the pad', async () => {
    const user = await open(example());
    await user.click(button('Corriger : tour 1 de Léa'));
    for (const key of ['9', '00']) await user.click(pick(key));
    expect(within(dialog()).getByRole('textbox')).toHaveValue('900');
  });

  it('gives a turn to another player', async () => {
    const user = await open(game(['Léa', 'Paul'], ['Léa', 800]));
    await user.click(button('Corriger : tour 1 de Léa'));
    await user.click(pick('Paul'));
    await user.click(button('Voir ce qui change'));
    await user.click(button('Valider la correction'));
    expect(actions()).toMatchObject([{ playerId: 'Paul', points: 800 }]);
  });

  it('deletes a turn', async () => {
    const user = await open(example());
    await user.click(button('Corriger : tour 1 de Léa'));
    await user.click(button('Supprimer ce tour'));
    expect(actions()).toHaveLength(2);
    await user.click(button('Valider la correction'));
    expect(actions()).toHaveLength(1);
  });

  it('inserts a forgotten turn before this one, once even on double tap', async () => {
    const user = await open(example());
    await user.click(button('Corriger : tour 1 de Léa'));
    await user.click(button('Ajouter un tour oublié avant'));
    await type(user, '1000');
    await user.click(button('Voir ce qui change'));
    await user.dblClick(button('Valider la correction'));
    expect(actions().map((a) => a.type === 'turn' && a.points)).toEqual([800, 1000, 800]);
  });

  it('removes a manual reset', async () => {
    const user = await open(game(['Léa', 'Paul'], ['Léa', 800], ['Paul', 900], { reset: 'Léa' }));
    await user.click(button('Corriger : tour 1 de Léa'));
    await user.click(button('Supprimer la remise à 0'));
    expect(dialog()).toHaveTextContent('Léa0 → 800');
    await user.click(button('Valider la correction'));
    expect(actions()).toHaveLength(2);
  });
});
