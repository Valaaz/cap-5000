import { useState, type FormEvent } from 'react';
import { t } from '../../i18n';
import { Button } from '../components/Button';
import { TopBar } from '../components/TopBar';
import styles from './RoomForm.module.css';

type Props = { onCreate: (name: string) => void; onBack: () => void; message?: string | null };

/** The host names themself before the room opens. */
export function ShareScreen({ onCreate, onBack, message }: Props) {
  const [name, setName] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) onCreate(name);
  };
  return (
    <main className={styles.screen}>
      <TopBar title={t('sharedGame')}>
        <Button variant="pill" onClick={onBack}>{t('back')}</Button>
      </TopBar>
      <form id="share" onSubmit={submit}>
        <label className={styles.field}>
          {t('yourName')}
          <input value={name} maxLength={16} onChange={(e) => setName(e.target.value)} />
        </label>
      </form>
      <div className={styles.footer}>
        {message && <div role="status" className={styles.message}>{message}</div>}
        <Button variant="primary" type="submit" form="share" disabled={!name.trim()}>{t('createRoom')}</Button>
      </div>
    </main>
  );
}
