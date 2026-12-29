import type { PlayerState } from '../../domain/types';
import { Button } from '../components/Button';
import { Sheet } from '../components/Sheet';

type Props = {
  title: string;
  players: PlayerState[];
  onPick: (id: string) => void;
  onClose: () => void;
};

export function PlayerPickerSheet({ title, players, onPick, onClose }: Props) {
  return (
    <Sheet title={title} onClose={onClose}>
      {players.map((p) => (
        <Button key={p.id} onClick={() => onPick(p.id)}>{p.name}</Button>
      ))}
    </Sheet>
  );
}
