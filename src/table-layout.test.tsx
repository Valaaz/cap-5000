import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { emptyStore, saveStore } from './data/storage';
import { game } from './domain/test-helpers';
import { renderApp } from './test-app';

const button = (name: string) => screen.getByRole('button', { name });

async function openTable() {
  saveStore(localStorage, { ...emptyStore(), current: { ...game(['Léa', 'Paul'], ['Léa', 800]), updatedAt: Date.now() } });
  renderApp();
  const user = userEvent.setup();
  await user.click(button('Classement'));
  document.documentElement.scrollTop = 500;
  await user.click(button('Voir le tableau détaillé'));
}

it('opens the table at its top', async () => {
  await openTable();
  expect(document.documentElement.scrollTop).toBe(0);
});

it('keeps the names and totals aligned while the scores scroll sideways', async () => {
  await openTable();
  const scores = screen.getByRole('region', { name: 'Scores de chaque tour' });
  scores.scrollLeft = 120;
  fireEvent.scroll(scores);
  const strips = document.querySelectorAll('[data-strip]');
  expect([...strips].map((strip) => strip.scrollLeft)).toEqual([120, 120]);
  // The strips are copies: the names are only announced once.
  expect(screen.getAllByRole('columnheader', { name: 'Léa' })).toHaveLength(1);
});
