import { useState, type FormEvent } from 'react';
import { t } from '../../i18n';
import { Button } from '../components/Button';
import { TopBar } from '../components/TopBar';
import styles from './RoomForm.module.css';

type Props = { onJoin: (code: string, name: string) => void; onBack: () => void; message?: string | null };

export function JoinScreen({ onJoin, onBack, message }: Props) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onJoin(code, name);
  };
  return (
    <main className={styles.screen}>
      <TopBar title={t('join')}>
        <Button variant="pill" onClick={onBack}>{t('back')}</Button>
      </TopBar>
      <form id="join" className={styles.field} onSubmit={submit}>
        <label className={styles.field}>
          {t('codeLabel')}
          <input className={styles.code} value={code} maxLength={12} autoCapitalize="characters" autoComplete="off"
            onChange={(e) => setCode(e.target.value)} />
        </label>
        <label className={styles.field}>
          {t('yourName')}
          <input value={name} maxLength={16} onChange={(e) => setName(e.target.value)} />
        </label>
      </form>
      <div className={styles.footer}>
        {message && <div role="status" className={styles.message}>{message}</div>}
        <Button variant="primary" type="submit" form="join" disabled={!code.trim() || !name.trim()}>{t('join')}</Button>
      </div>
    </main>
  );
}
