import { t } from '../../i18n';
import { Button } from '../components/Button';
import styles from './HomeScreen.module.css';

type Props = {
  onResume?: () => void;
  /** The game to go back to is over. */
  finished?: boolean;
  /** Rooms need the network. */
  offline?: boolean;
  onNewGame: () => void;
  onHistory: () => void;
  /** Absent when rooms are not available. */
  onShare?: () => void;
  onJoin?: () => void;
};

export function HomeScreen({ offline, finished, onResume, onNewGame, onHistory, onShare, onJoin }: Props) {
  return (
    <main className={styles.screen}>
      <h1 className={styles.title}>{t('appName')}</h1>
      <div className={styles.menu}>
        {onResume && <Button variant="primary" onClick={onResume}>{t(finished ? 'seeFinished' : 'resume')}</Button>}
        <Button variant={onResume ? 'neutral' : 'primary'} onClick={onNewGame}>{t('newGame')}</Button>
        {onShare && <Button disabled={offline} onClick={onShare}>{t('sharedGame')}</Button>}
        {onJoin && <Button disabled={offline} onClick={onJoin}>{t('joinGame')}</Button>}
        {offline && onShare && <p role="status" className={styles.problem}>{t('sharedOffline')}</p>}
        <Button onClick={onHistory}>{t('pastGames')}</Button>
      </div>
    </main>
  );
}
