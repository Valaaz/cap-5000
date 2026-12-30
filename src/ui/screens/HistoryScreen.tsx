import { useState } from 'react';
import { replay } from '../../domain/replay';
import type { Game } from '../../domain/types';
import { t } from '../../i18n';
import { Button } from '../components/Button';
import { TopBar } from '../components/TopBar';
import { ConfirmSheet } from '../sheets/ConfirmSheet';
import { playedOn } from './playedOn';
import styles from './HistoryScreen.module.css';

const DURATIONS = [1, 3, 6, 12];

type Props = {
  games: Game[];
  months: number;
  onMonths: (months: number) => void;
  /** How many games a duration would erase. */
  erasedBy: (months: number) => number;
  onOpen: (id: string) => void;
  onBack: () => void;
};

export function HistoryScreen({ games, months, onMonths, erasedBy, onOpen, onBack }: Props) {
  const [asked, setAsked] = useState<number | null>(null);
  const erased = asked === null ? 0 : erasedBy(asked);
  const choose = (n: number) => (erasedBy(n) ? setAsked(n) : onMonths(n));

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
      <div className={styles.keep} role="group" aria-label={t('keepFor')}>
        <div>{t('keepFor')}</div>
        <div className={styles.durations}>
          {DURATIONS.map((n) => (
            <Button key={n} variant={n === months ? 'primary' : 'neutral'} aria-pressed={n === months}
              onClick={() => choose(n)}>{n === 12 ? t('oneYear') : t('months', { n })}</Button>
          ))}
        </div>
        <div className={styles.hint}>{t('keepHint')}</div>
      </div>
      {asked !== null && (
        <ConfirmSheet title={erased === 1 ? t('eraseOne') : t('eraseMany', { n: erased })}
          onClose={() => setAsked(null)} onConfirm={() => { onMonths(asked); setAsked(null); }} />
      )}
    </main>
  );
}
