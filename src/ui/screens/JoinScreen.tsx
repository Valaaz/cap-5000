import { useState, type FormEvent } from 'react';
import { t } from '../../i18n';
import { useBackClose } from '../../state/useBackClose';
import { Button } from '../components/Button';
import { TopBar } from '../components/TopBar';
import { ScanScreen } from './ScanScreen';
import styles from './RoomForm.module.css';

type Props = { onJoin: (code: string, name: string) => void; onBack: () => void; message?: string | null };

export function JoinScreen({ onJoin, onBack, message }: Props) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [scanning, setScanning] = useState(false);
  useBackClose(scanning, () => setScanning(false), 4);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onJoin(code, name);
  };
  if (scanning)
    return (
      <ScanScreen onCancel={() => setScanning(false)}
        onCode={(found) => { setCode(found); setScanning(false); }} />
    );
  return (
    <main className={styles.screen}>
      <TopBar title={t('join')}>
        <Button variant="pill" onClick={onBack}>{t('back')}</Button>
      </TopBar>
      <Button variant="outline" onClick={() => setScanning(true)}>{t('scan')}</Button>
      <p className={styles.message}>{t('or')}</p>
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
        {message && <div role="status" className={styles.problem}>{message}</div>}
        <Button variant="primary" type="submit" form="join" disabled={!code.trim() || !name.trim()}>{t('join')}</Button>
      </div>
    </main>
  );
}
