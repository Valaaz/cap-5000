import { t } from '../../i18n';
import { Button } from '../components/Button';
import styles from './RoomForm.module.css';

/** The room has nothing to show: still loading, closed, or without this player. */
export function RoomNotice({ text, onLeave }: { text: string; onLeave: () => void }) {
  return (
    <main className={styles.screen}>
      <p className={styles.problem}>{text}</p>
      <Button variant="primary" onClick={onLeave}>{t('home')}</Button>
    </main>
  );
}
