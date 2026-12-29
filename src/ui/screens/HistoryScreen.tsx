import { replay } from '../../domain/replay';
import type { Game } from '../../domain/types';
import { t } from '../../i18n';
import { Button } from '../components/Button';
import { TopBar } from '../components/TopBar';
import { playedOn } from './playedOn';
import styles from './HistoryScreen.module.css';

type Props = { games: Game[]; onOpen: (id: string) => void; onBack: () => void };

export function HistoryScreen({ games, onOpen, onBack }: Props) {
  return (
    <main className={styles.screen}>
      <TopBar title={t('pastGames')}>
        <Button variant="pill" onClick={onBack}>{t('back')}</Button>
      </TopBar>
      {!games.length && <p className={styles.empty}>{t('noPastGames')}</p>}
      <ul className={styles.list}>
        {games.map((game) => {
          const { winnerId, players, order } = replay(game);
          return (
            <li key={game.id}>
              <button type="button" className={styles.game} onClick={() => onOpen(game.id)}>
                <span className={styles.date}>{playedOn(game)}</span>
                <span className={styles.result}>
                  {winnerId ? t('wonBy', { name: players[winnerId].name }) : t('unfinished')}
                </span>
                <span className={styles.names}>{order.map((id) => players[id].name).join(', ')}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
