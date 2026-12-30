import { useState } from 'react';
import { deleteAction, diff, editTurn, insertTurn, type Changes, type Moment } from '../../domain/edit';
import { replay } from '../../domain/replay';
import type { Cell } from '../../domain/rounds';
import type { Game, PlayerId, TurnAction } from '../../domain/types';
import { pointsError } from '../../domain/validate';
import { t, type MessageKey } from '../../i18n';
import type { GameApi } from '../../state/useGame';
import { newId } from '../../state/useStore';
import { Button } from '../components/Button';
import { NumberPad } from '../components/NumberPad';
import { Sheet } from '../components/Sheet';
import styles from './CorrectionSheet.module.css';

/** The table cell being corrected. */
export type Target = { cell: Cell; playerId: PlayerId; turn: number };
type Change = (game: Game) => Game;

type Props = { api: GameApi; target: Target; onClose: () => void };

export function CorrectionSheet({ api, target, onClose }: Props) {
  const { game, state } = api;
  const { turnId, resetIds = [] } = target.cell;
  const original = game.actions.find((a): a is TurnAction => a.id === turnId && a.type === 'turn');
  const [inserting, setInserting] = useState(false);
  const [playerId, setPlayerId] = useState(target.playerId);
  const [draft, setDraft] = useState(''); // empty keeps the old score
  const [pending, setPending] = useState<Change | null>(null);

  // Someone can be missing from a state: a player added after a win is not in the game.
  const names = (id: PlayerId) =>
    game.players.find((p) => p.id === id)?.name ??
    game.actions.flatMap((a) => (a.type === 'addPlayer' && a.playerId === id ? [a.name] : []))[0] ??
    '';

  if (pending) {
    return (
      <Sheet title={t('changesTitle')} onClose={onClose}>
        <ChangeList changes={diff(state, replay(pending(game)))} name={names} target={game.settings.target} />
        <Button variant="primary" onClick={() => { api.correct(pending); onClose(); }}>{t('applyCorrection')}</Button>
        <Button onClick={() => setPending(null)}>{t('goBack')}</Button>
      </Sheet>
    );
  }

  const victims = state.log.find((e) => e.action.id === turnId)?.resets ?? [];
  const vars = { turn: target.turn, name: names(target.playerId) };
  const points = draft || inserting ? Number(draft) : (original?.points ?? 0);
  const invalid = !!pointsError(points);
  const unchanged = !inserting && playerId === original?.playerId && points === original?.points;
  const ready = !(inserting && !draft) && !invalid && !unchanged;
  // Only who was in the game at that moment can have played the turn.
  const index = game.actions.findIndex((a) => a.id === turnId);
  const then = replay({ ...game, actions: game.actions.slice(0, Math.max(0, index)) });
  const players = then.order.map((id) => then.players[id]).filter((p) => !p.removed);
  const change = (value: string) => setDraft(value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 5));

  const submit = () => {
    if (!ready || !original) return;
    if (!inserting) return setPending(() => (g: Game) => editTurn(g, original.id, { playerId, points }));
    const turn: TurnAction = { ...original, id: newId(), playerId, points };
    setPending(() => (g: Game) => insertTurn(g, original.id, turn));
  };
  const remove = (id: string) => setPending(() => (g: Game) => deleteAction(g, id));

  return (
    <Sheet title={t(inserting ? 'forgottenTitle' : 'correctTitle', vars)} onClose={onClose}>
      {victims.length > 0 && !inserting && (
        <div className={styles.before}>{t('resetBy', { names: victims.map(names).join(', ') })}</div>
      )}
      {original && (
        <form className={styles.form} onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <div className={styles.players}>
            {players.map((p) => (
              <Button key={p.id} variant={p.id === playerId ? 'primary' : 'neutral'} className={styles.player}
                aria-pressed={p.id === playerId} onClick={() => setPlayerId(p.id)}>{p.name}</Button>
            ))}
          </div>
          <input className={styles.value} inputMode="none" aria-label={t('pointsOf', { name: names(playerId) })}
            placeholder={inserting ? '0' : String(original.points)} value={draft} onChange={(e) => change(e.target.value)} />
          <div role="status" className={draft && invalid ? styles.error : styles.before}>
            {draft && invalid ? t('errorMultiple') : inserting ? '' : t('previousValue', { value: original.points })}
          </div>
          <NumberPad onKey={(key) => change(draft + key)} onErase={() => setDraft(draft.slice(0, -1))} />
          <Button type="submit" variant="primary" disabled={!ready}>{t('seeChanges')}</Button>
        </form>
      )}
      {original && !inserting && (
        <div className={styles.others}>
          <Button onClick={() => { setInserting(true); setDraft(''); }}>{t('addForgotten')}</Button>
          <Button variant="danger" onClick={() => remove(original.id)}>{t('deleteTurn')}</Button>
        </div>
      )}
      {!inserting && resetIds.map((id, i) => (
        <Button key={id} onClick={() => remove(id)}>
          {resetIds.length > 1 ? t('deleteResetNumbered', { n: i + 1 }) : t('deleteReset')}
        </Button>
      ))}
    </Sheet>
  );
}

function ChangeList({ changes, name, target }: { changes: Changes; name: (id: PlayerId) => string; target: number }) {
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
      {warnings.map((warning) => <p key={warning} className={styles.warning}>{warning}</p>)}
    </div>
  );
}
