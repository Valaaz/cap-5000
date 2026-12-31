import { t } from '../../i18n';
import { Button } from '../components/Button';
import { Sheet } from '../components/Sheet';

// A player of a shared game has neither button: the host decides what comes next.
type Props = { name: string; onNewGame?: () => void; onUndo?: () => void; onClose: () => void };

export function WinnerSheet({ name, onNewGame, onUndo, onClose }: Props) {
  return (
    <Sheet title={t('winner', { name })} onClose={onClose}>
      {onNewGame && <Button variant="primary" onClick={onNewGame}>{t('newGame')}</Button>}
      {onUndo && <Button onClick={onUndo}>{t('undoLast')}</Button>}
    </Sheet>
  );
}
