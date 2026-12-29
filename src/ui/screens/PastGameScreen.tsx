import { replay } from '../../domain/replay';
import type { Game } from '../../domain/types';
import { t } from '../../i18n';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { ScoreTable } from '../components/ScoreTable';
import { TopBar } from '../components/TopBar';
import { playedOn } from './playedOn';
import styles from './PastGameScreen.module.css';

export function PastGameScreen({ game, onBack }: { game: Game; onBack: () => void }) {
  const state = replay(game);
  const ranking = state.order
    .map((id) => state.players[id])
    .filter((p) => !p.removed)
    .sort((a, b) => b.total - a.total);

  return (
    <main className={styles.screen} data-wide>
      <TopBar title={t('pastGame')}>
        <Button variant="pill" onClick={onBack}>{t('back')}</Button>
      </TopBar>
      <p className={styles.date}>
        {playedOn(game)} · {state.winnerId ? t('wonBy', { name: state.players[state.winnerId].name }) : t('unfinished')}
      </p>
      <Card>
        <ol className={styles.ranking}>
          {ranking.map((p, i) => (
            <li key={p.id}>
              <span className={styles.order}>{i + 1}</span>
              <span className={styles.name}>{p.name}</span>
              <span className={styles.score}>{p.total}</span>
            </li>
          ))}
        </ol>
      </Card>
      <div className={styles.table} role="region" aria-label={t('tableLabel')} tabIndex={0}>
        <ScoreTable state={state} />
      </div>
    </main>
  );
}
