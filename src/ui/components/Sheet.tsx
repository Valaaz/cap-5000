import { useEffect, type ReactNode } from 'react';
import { t } from '../../i18n';
import { useBackClose } from '../../state/useBackClose';
import { Button } from './Button';
import styles from './Sheet.module.css';

type Props = { title: string; onClose: () => void; children: ReactNode };

export function Sheet({ title, onClose, children }: Props) {
  useBackClose(true, onClose);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  return (
    <div className={styles.veil} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-label={title}>
        <div className={styles.head}>
          <div className={styles.title}>{title}</div>
          <Button variant="outline" onClick={onClose}>{t('close')}</Button>
        </div>
        {children}
      </div>
    </div>
  );
}
