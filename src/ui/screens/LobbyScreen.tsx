import { useState, type FormEvent, type ReactNode } from 'react';
import type { Room } from '../../data/room';
import type { Game } from '../../domain/types';
import { MAX_PLAYERS, MIN_PLAYERS, normalizeName } from '../../domain/validate';
import { t } from '../../i18n';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { ConfirmButton } from '../components/ConfirmButton';
import { GameSettings } from '../components/GameSettings';
import { QrCode } from '../components/QrCode';
import { Sheet } from '../components/Sheet';
import { SortableList } from '../components/SortableList';
import { TopBar } from '../components/TopBar';
import { ConfirmSheet } from '../sheets/ConfirmSheet';
import styles from './LobbyScreen.module.css';

type Props = {
  room: Room;
  uid: string;
  code: string;
  onEdit: (edit: (game: Game) => Game) => Promise<unknown>;
  onLaunch: () => void;
  onQuit: () => void;
  onHome: () => void;
};

type Player = Game['players'][number];

export function LobbyScreen({ room, uid, code, onEdit, onLaunch, onQuit, onHome }: Props) {
  const host = uid === room.hostId;
  const [sheet, setSheet] = useState<'add' | 'launch' | 'quit' | null>(null);
  // The order shown while a move is on its way to the server.
  const [moved, setMoved] = useState<Player[] | null>(null);
  const players = moved ?? room.game.players;
  const phones = new Set(Object.values(room.members));
  const me = room.members[uid];
  const close = () => setSheet(null);

  const reorder = (next: Player[]) => {
    setMoved(next);
    const rank = new Map(next.map((p, i) => [p.id, i]));
    const at = (p: Player) => rank.get(p.id) ?? next.length; // someone who just joined goes last
    void onEdit((g) => ({ ...g, players: [...g.players].sort((a, b) => at(a) - at(b)) }))
      .then(() => setMoved((latest) => (latest === next ? null : latest)));
  };
  const tag = (p: Player) =>
    t(p.id === room.members[room.hostId] ? 'hostTag' : phones.has(p.id) ? 'connected' : 'noPhone');

  let list: ReactNode;
  if (host)
    list = (
      <SortableList items={players} label={(p) => p.name} onReorder={reorder}
        renderItem={(p) => (
          <>
            <span className={styles.name}>{p.name}</span>
            <span className={styles.tag}>{tag(p)}</span>
            <button type="button" className={styles.remove} aria-label={t('remove', { name: p.name })}
              onClick={() => void onEdit((g) => ({ ...g, players: g.players.filter((o) => o.id !== p.id) }))}>×</button>
          </>
        )} />
    );
  else
    list = (
      <Card>
        <ol className={styles.names}>
          {players.map((p) => <li key={p.id}>{p.id === me ? t('nameIsYou', { name: p.name }) : p.name}</li>)}
        </ol>
      </Card>
    );

  return (
    <main className={styles.screen}>
      <TopBar title={t('lobby')} leading={
        <button type="button" className={styles.home} aria-label={t('home')} onClick={onHome}>⌂</button>
      }>
        <Button variant="pill" onClick={() => setSheet('quit')}>{t('quit')}</Button>
      </TopBar>

      {host ? (
        <>
          <div className={styles.invite}>
            <QrCode code={code} />
            <div className={styles.code}>{code}</div>
            <div>{t('howToJoin', { host: window.location.host })}</div>
          </div>
          <GameSettings value={room.game.settings}
            onChange={(settings) => void onEdit((g) => ({ ...g, settings }))} />
        </>
      ) : (
        <p className={styles.welcome}>
          {t('youAreIn', { name: players.find((p) => p.id === me)?.name ?? '' })}<br />{t('waitHost')}
        </p>
      )}

      {list}

      {host ? (
        <>
          {players.length < MAX_PLAYERS && (
            <Button variant="outline" onClick={() => setSheet('add')}>{t('addWithoutPhone')}</Button>
          )}
          <div className={styles.footer}>
            <Button variant="primary" disabled={players.length < MIN_PLAYERS} onClick={() => setSheet('launch')}>
              {t('launch')}
            </Button>
          </div>
        </>
      ) : (
        <p className={styles.welcome}>{t('rules', room.game.settings)}</p>
      )}

      {sheet === 'add' && (
        <AddPlayerSheet taken={players.map((p) => p.name)} onClose={close}
          onAdd={(name) => {
            const player = { id: crypto.randomUUID(), name };
            void onEdit((g) => ({ ...g, players: [...g.players, player] }));
            close();
          }} />
      )}
      {sheet === 'launch' && (
        <Sheet title={t('launchQuestion', { n: players.length })} onClose={close}>
          <p>{t('launchDetail')}</p>
          <ConfirmButton variant="primary" onClick={() => { close(); onLaunch(); }}>{t('launchShort')}</ConfirmButton>
        </Sheet>
      )}
      {sheet === 'quit' && (
        <ConfirmSheet title={t(host ? 'quitAsHost' : 'quitAsPlayer')} onClose={close} onConfirm={onQuit} />
      )}
    </main>
  );
}

function AddPlayerSheet({ taken, onAdd, onClose }: { taken: string[]; onAdd: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState('');
  const free = !!name.trim() && !taken.some((other) => normalizeName(other) === normalizeName(name));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (free) onAdd(name.trim());
  };
  return (
    <Sheet title={t('addWithoutPhone')} onClose={onClose}>
      <form className={styles.add} onSubmit={submit}>
        <input aria-label={t('playerName')} placeholder={t('playerName')} value={name} maxLength={16}
          autoFocus onChange={(e) => setName(e.target.value)} />
        <Button variant="primary" type="submit" disabled={!free}>{t('add')}</Button>
      </form>
    </Sheet>
  );
}
