import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { Sheet } from './Sheet';

it('closes on a tap outside the panel, not inside it', async () => {
  const onClose = vi.fn();
  render(<Sheet title="Titre" onClose={onClose}><p>Contenu</p></Sheet>);
  const user = userEvent.setup();
  await user.click(screen.getByText('Contenu'));
  await user.click(screen.getByRole('dialog'));
  expect(onClose).not.toHaveBeenCalled();
  await user.click(screen.getByRole('dialog').parentElement!);
  expect(onClose).toHaveBeenCalledTimes(1);
});
