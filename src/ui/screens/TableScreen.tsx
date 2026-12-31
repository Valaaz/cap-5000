import { useState } from 'react';
import { t } from '../../i18n';
import type { GameApi } from '../../state/useGame';
import { Button } from '../components/Button';
import { ScoreTable } from '../components/ScoreTable';
import { TopBar } from '../components/TopBar';
import { CorrectionSheet, type Target } from '../sheets/CorrectionSheet';
import styles from './TableScreen.module.css';

export function TableScreen({ api, onBack }: { api: GameApi; onBack: () => void }) {
  const { state } = api;
  const [target, setTarget] = useState<Target | null>(null);
  return (
    <main className={styles.screen} data-wide>
      <div className={styles.bar}>
        <TopBar title={t('table')}>
          <Button variant="pill" onClick={onBack}>{t('back')}</Button>
        </TopBar>
      </div>
      {api.rights.correct && <p className={styles.hint}>{t('correctHint')}</p>}
      <ScoreTable state={state} onPick={api.rights.correct ? setTarget : undefined} />
      {target && <CorrectionSheet api={api} target={target} onClose={() => setTarget(null)} />}
    </main>
  );
}
