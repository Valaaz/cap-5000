// A broken screen must offer a way out instead of staying blank.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { emptyStore, loadStore, saveStore } from './data/storage';
import { Crash } from './ui/components/Crash';

function Broken(): never {
  throw new Error('broken');
}
const show = (reload: () => void) => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  render(<Crash reload={reload}><Broken /></Crash>);
};

it('offers to restart, and keeps everything', async () => {
  saveStore(localStorage, { ...emptyStore(), room: { code: 'K7QM' } });
  const reload = vi.fn();
  show(reload);
  await userEvent.click(screen.getByRole('button', { name: 'Relancer' }));
  expect(reload).toHaveBeenCalled();
  expect(loadStore(localStorage).store.room?.code).toBe('K7QM');
});

it('lets a phone leave the room that breaks it', async () => {
  saveStore(localStorage, { ...emptyStore(), room: { code: 'K7QM' } });
  const reload = vi.fn();
  show(reload);
  await userEvent.click(screen.getByRole('button', { name: 'Quitter la partie partagée' }));
  expect(reload).toHaveBeenCalled();
  expect(loadStore(localStorage).store.room).toBeUndefined();
  expect(loadStore(localStorage).store.toQuit).toContain('K7QM');
});
