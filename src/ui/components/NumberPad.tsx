import { t } from '../../i18n';
import styles from './NumberPad.module.css';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0'];

export function NumberPad({ onKey, onErase }: { onKey: (key: string) => void; onErase: () => void }) {
  return (
    <div className={styles.pad}>
      {KEYS.map((key) => (
        <button key={key} type="button" className={styles.key} onClick={() => onKey(key)}>{key}</button>
      ))}
      <button type="button" className={styles.key} aria-label={t('erase')} onClick={onErase}>
        <svg width="36" height="28" viewBox="0 0 36 28" fill="currentColor" aria-hidden="true">
          <path fillRule="evenodd" d="M11 2H32a3 3 0 0 1 3 3V23a3 3 0 0 1-3 3H11L1 14ZM17 7.5L14.5 10L18.5 14L14.5 18L17 20.5L21 16.5L25 20.5L27.5 18L23.5 14L27.5 10L25 7.5L21 11.5Z" />
        </svg>
      </button>
    </div>
  );
}
