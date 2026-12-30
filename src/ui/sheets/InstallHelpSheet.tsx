import { t } from '../../i18n';
import { Button } from '../components/Button';
import { Sheet } from '../components/Sheet';

/** iOS never offers installation by itself, and may erase the data of a site that is not installed. */
export function needsInstallHelp() {
  const standalone =
    (navigator as { standalone?: boolean }).standalone === true ||
    window.matchMedia?.('(display-mode: standalone)').matches;
  // An iPad presents itself as a Mac: only the touch screen tells them apart.
  const ios =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return ios && !standalone;
}

export function InstallHelpSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title={t('installTitle')} onClose={onClose}>
      <p>{t('installSteps')}</p>
      <Button variant="primary" onClick={onClose}>{t('understood')}</Button>
    </Sheet>
  );
}
