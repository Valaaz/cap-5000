import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SetupScreen } from './SetupScreen';

const setup = (names: string[]) => {
  const onStart = vi.fn();
  render(<SetupScreen initialNames={names} onStart={onStart} />);
  return { onStart, user: userEvent.setup() };
};
const names = () => screen.getAllByRole('textbox').map((i) => (i as HTMLInputElement).value);
const start = () => screen.getByRole('button', { name: 'Commencer la partie' });

describe('SetupScreen', () => {
  it('starts with the typed players and default settings', async () => {
    const { user, onStart } = setup(['Léa', 'Paul']);
    await user.click(start());
    expect(onStart).toHaveBeenCalledWith(['Léa', 'Paul'], { target: 5000, opening: 750 });
  });

  it('blocks start with a duplicate name', () => {
    setup(['Léa', ' léa ']);
    expect(start()).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('Deux joueurs ont le même nom');
  });

  it('limits names to 16 characters', () => {
    setup(['Léa', 'Paul']);
    expect(screen.getAllByRole('textbox')[0]).toHaveAttribute('maxlength', '16');
  });

  it('blocks a target of 5020 with the error message', async () => {
    const { user } = setup(['Léa', 'Paul']);
    await user.click(screen.getByRole('button', { name: /Score à atteindre/ }));
    const field = screen.getByRole('textbox', { name: 'Score à atteindre' });
    await user.clear(field);
    await user.type(field, '5020');
    expect(screen.getByRole('dialog')).toHaveTextContent('Le score doit être un multiple de 50');
    expect(screen.getByRole('button', { name: 'Valider' })).toBeDisabled();
  });

  it('keyboard arrows reorder players', async () => {
    const { user } = setup(['Léa', 'Paul', 'Marie']);
    screen.getByRole('button', { name: /Déplacer Léa/ }).focus();
    await user.keyboard('{ArrowDown}');
    expect(names()).toEqual(['Paul', 'Léa', 'Marie']);
  });

  it('adds and removes players', async () => {
    const { user } = setup(['Léa', 'Paul']);
    await user.click(screen.getByRole('button', { name: 'Ajouter un joueur' }));
    expect(names()).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: 'Retirer Léa' }));
    expect(names()).toEqual(['Paul', '']);
  });

  it('shows an edit icon on both settings', () => {
    setup(['Léa', 'Paul']);
    for (const name of [/Score à atteindre/, /Minimum pour ouvrir/])
      expect(screen.getByRole('button', { name }).querySelector('svg')!.parentElement).toHaveTextContent(/^\d+$/);
  });

  it('steps the target by 100', async () => {
    const { user } = setup(['Léa', 'Paul']);
    await user.click(screen.getByRole('button', { name: /Score à atteindre/ }));
    const field = screen.getByRole('textbox', { name: 'Score à atteindre' });
    await user.click(screen.getByRole('button', { name: 'Augmenter' }));
    expect(field).toHaveValue('5100');
    await user.click(screen.getByRole('button', { name: 'Diminuer' }));
    await user.click(screen.getByRole('button', { name: 'Diminuer' }));
    expect(field).toHaveValue('4900');
  });
});
