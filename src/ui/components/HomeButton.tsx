import { t } from '../../i18n';
import styles from './HomeButton.module.css';

export function HomeButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className={styles.home} aria-label={t('home')} onClick={onClick}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 3 2 12h3v8h5v-6h4v6h5v-8h3z" />
      </svg>
    </button>
  );
}
