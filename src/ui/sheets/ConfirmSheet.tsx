import { t } from '../../i18n';
import { Button } from '../components/Button';
import { Sheet } from '../components/Sheet';

type Props = { title: string; onConfirm: () => void; onClose: () => void };

export function ConfirmSheet({ title, onConfirm, onClose }: Props) {
  return (
    <Sheet title={title} onClose={onClose}>
      <Button variant="danger" onClick={onConfirm}>{t('confirm')}</Button>
    </Sheet>
  );
}
