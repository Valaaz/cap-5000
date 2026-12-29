import { rounds, type Cell } from '../../domain/rounds';
import type { GameState } from '../../domain/types';
import { t } from '../../i18n';
import { Button } from '../components/Button';
import { TopBar } from '../components/TopBar';
import styles from './TableScreen.module.css';

function ScoreCell({ cell }: { cell?: Cell }) {
  if (!cell) return <td />;
  return (
    <td>
      <div className={styles.total}>{cell.total}</div>
      {cell.points !== null && <div className={styles.points}>{cell.points ? `+${cell.points}` : '0'}</div>}
      {cell.reset && <div className={styles.reset}>{t('wasReset')}</div>}
    </td>
  );
}

export function TableScreen({ state, onBack }: { state: GameState; onBack: () => void }) {
  const players = state.order.map((id) => state.players[id]);
  return (
    <main className={styles.screen} data-wide>
      <TopBar title={t('table')}>
        <Button variant="pill" onClick={onBack}>{t('back')}</Button>
      </TopBar>
      <div className={styles.scroll} tabIndex={0} role="region" aria-label={t('tableLabel')}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">{t('turnColumn')}</th>
              {players.map((p) => <th key={p.id} scope="col">{p.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {rounds(state).map((round, i) => (
              <tr key={i}>
                <th scope="row">{i + 1}</th>
                {players.map((p) => <ScoreCell key={p.id} cell={round[p.id]} />)}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">=</th>
              {players.map((p) => <td key={p.id}>{p.total}</td>)}
            </tr>
          </tfoot>
        </table>
      </div>
    </main>
  );
}
