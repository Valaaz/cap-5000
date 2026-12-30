import { useState, type ComponentProps } from 'react';
import { Button } from './Button';
import { tapGuard } from './tapGuard';

type Props = Omit<ComponentProps<typeof Button>, 'onClick'> & { onClick: () => void };

export function ConfirmButton({ onClick, ...props }: Props) {
  const [shown] = useState(() => Date.now());
  return <Button {...props} onClick={() => { if (Date.now() - shown >= tapGuard.ms) onClick(); }} />;
}
