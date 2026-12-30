import type { Changes, Moment } from '../../domain/edit';
import type { Game, PlayerId } from '../../domain/types';
import { t, type MessageKey } from '../../i18n';
import styles from './ChangeList.module.css';

/** Someone can be missing from a state: a player added after a win is not in the game. */
export const playerName = (game: Game, id: PlayerId) =>
  game.players.find((p) => p.id === id)?.name ??
  game.actions.flatMap((a) => (a.type === 'addPlayer' && a.playerId === id ? [a.name] : []))[0] ??
  '';

export function ChangeList({ game, changes }: { game: Game; changes: Changes }) {
  const name = (id: PlayerId) => playerName(game, id);
  const { target } = game.settings;
  const { totals, zombie, winner, turn, ignored } = changes;
  const lines = (key: MessageKey, moments: Moment[]) =>
    moments.map((m) => t(key, { name: name(m.playerId), turn: m.turn }));
  const warnings = [
    ...lines('newLostTurn', changes.newLost),
    ...lines('lostReset', changes.lostResets),
    ...lines('newReset', changes.newResets),
    ...lines('keptReset', changes.keptResets),
    ...changes.gone.map((id) => t('playerGone', { name: name(id) })),
    ...changes.opening.map((o) => t(o.opened ? 'nowOpened' : 'nowClosed', { name: name(o.playerId) })),
  ];
  if (zombie !== undefined) {
    warnings.push(
      zombie
        ? t('zombieNow', { name: name(zombie.holderId), target, names: zombie.pending.map(name).join(', ') })
        : t('zombieEnds'),
    );
  }
  if (winner !== undefined) warnings.push(winner ? t('winnerNew', { name: name(winner) }) : t('winnerGone'));
  if (turn) warnings.push(t('nowTurnOf', { name: name(turn) }));
  if (ignored) warnings.push(t('ignoredTurns', { n: ignored }));

  return (
    <div>
      {totals.map((total) => (
        <div key={total.playerId} className={styles.total}>
          <span>{name(total.playerId)}</span>
          <span className={styles.numbers}>
            <span className={styles.old}>{total.before}</span> → {total.after}
          </span>
        </div>
      ))}
      {!totals.length && <p>{t('noChange')}</p>}
      {warnings.map((warning, i) => <p key={i} className={styles.warning}>{warning}</p>)}
    </div>
  );
}
