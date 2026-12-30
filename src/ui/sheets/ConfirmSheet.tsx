import type { ReactNode } from 'react';
import { t } from '../../i18n';
import { ConfirmButton } from '../components/ConfirmButton';
import { Sheet } from '../components/Sheet';

type Props = { title: string; onConfirm: () => void; onClose: () => void; children?: ReactNode };

export function ConfirmSheet({ title, onConfirm, onClose, children }: Props) {
  return (
    <Sheet title={title} onClose={onClose}>
      {children}
      <ConfirmButton variant="danger" onClick={onConfirm}>{t('confirm')}</ConfirmButton>
    </Sheet>
  );
}
