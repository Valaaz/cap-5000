import { t } from '../../i18n';
import { Button } from '../components/Button';
import styles from './HomeScreen.module.css';

type Props = { onResume?: () => void; onNewGame: () => void; onHistory: () => void };

export function HomeScreen({ onResume, onNewGame, onHistory }: Props) {
  return (
    <main className={styles.screen}>
      <h1 className={styles.title}>{t('appName')}</h1>
      <div className={styles.menu}>
        {onResume && <Button variant="primary" onClick={onResume}>{t('resume')}</Button>}
        <Button variant={onResume ? 'neutral' : 'primary'} onClick={onNewGame}>{t('newGame')}</Button>
        <Button onClick={onHistory}>{t('pastGames')}</Button>
      </div>
    </main>
  );
}
