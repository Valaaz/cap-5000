import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { t } from '../../i18n';
import styles from './SortableList.module.css';

type Props<T> = {
  items: T[];
  label: (item: T, index: number) => string;
  onReorder: (items: T[]) => void;
  renderItem: (item: T, index: number) => ReactNode;
};

const GAP = 10;

/** Vertical list reordered by dragging the six-dot handle, or with the arrow keys. */
export function SortableList<T extends { id: string }>({ items, label, onReorder, renderItem }: Props<T>) {
  const [dragged, setDragged] = useState<string | null>(null);
  const drag = useRef<{ id: string; y: number; step: number } | null>(null);

  const move = (id: string, direction: number) => {
    const from = items.findIndex((i) => i.id === id);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= items.length) return;
    const next = [...items];
    [next[from], next[to]] = [next[to], next[from]];
    onReorder(next);
  };

  const down = (id: string) => (e: PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const row = e.currentTarget.closest('li')!;
    drag.current = { id, y: e.clientY, step: row.getBoundingClientRect().height + GAP };
    setDragged(id);
  };

  const follow = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const delta = e.clientY - d.y;
    if (Math.abs(delta) <= d.step / 2) return;
    const direction = Math.sign(delta);
    d.y += direction * d.step;
    move(d.id, direction);
  };

  const up = () => {
    drag.current = null;
    setDragged(null);
  };

  const key = (id: string) => (e: KeyboardEvent) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    move(id, e.key === 'ArrowUp' ? -1 : 1);
  };

  return (
    <ol className={styles.list}>
      {items.map((item, index) => (
        <li key={item.id} className={`${styles.row} ${dragged === item.id ? styles.dragged : ''}`}>
          <button
            type="button"
            className={styles.handle}
            aria-label={t('move', { name: label(item, index) })}
            onPointerDown={down(item.id)}
            onPointerMove={follow}
            onPointerUp={up}
            onPointerCancel={up}
            onKeyDown={key(item.id)}
          >
            <svg width="14" height="22" viewBox="0 0 14 22" fill="currentColor" aria-hidden="true">
              {[3, 11, 19].flatMap((y) => [3, 11].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.5" />))}
            </svg>
          </button>
          <span className={styles.rank}>{index + 1}</span>
          {renderItem(item, index)}
        </li>
      ))}
    </ol>
  );
}
