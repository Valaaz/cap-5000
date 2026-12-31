import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { t } from '../../i18n';
import styles from './SortableList.module.css';

type Props<T> = {
  items: T[];
  label: (item: T, index: number) => string;
  onReorder: (items: T[]) => void;
  renderItem: (item: T, index: number) => ReactNode;
};

const GAP = 10;
const SLIDE_MS = 180;
// Within this distance of the top or bottom of the screen, a drag scrolls the page.
const EDGE = 80;
const SCROLL_STEP = 8;

/** Vertical list reordered by dragging the six-dot handle, or with the arrow keys. */
export function SortableList<T extends { id: string }>({ items, label, onReorder, renderItem }: Props<T>) {
  // `offset` is how far the pointer is from the slot the row currently occupies.
  const [dragged, setDragged] = useState<{ id: string; offset: number } | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const tops = useRef(new Map<string, number>());
  // The pointer listeners outlive a render: they read the latest order from here.
  const latest = useRef(items);
  latest.current = items;
  const busy = useRef(false); // one row, one finger

  // Rows that changed place slide from where they were.
  useLayoutEffect(() => {
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    Array.from(list.current?.children ?? []).forEach((child, index) => {
      const row = child as HTMLElement;
      const id = items[index].id;
      const before = tops.current.get(id);
      const now = row.offsetTop; // ignores the transforms in progress
      if (!still && before !== undefined && before !== now && id !== dragged?.id) {
        row.animate?.([{ transform: `translateY(${before - now}px)` }, { transform: 'none' }], {
          duration: SLIDE_MS,
          easing: 'ease-out',
        });
      }
      tops.current.set(id, now);
    });
  });

  const move = (id: string, direction: number) => {
    const all = latest.current;
    const from = all.findIndex((i) => i.id === id);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= all.length) return false;
    const next = [...all];
    [next[from], next[to]] = [next[to], next[from]];
    latest.current = next;
    onReorder(next);
    return true;
  };

  const down = (id: string) => (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || busy.current) return;
    busy.current = true;
    const { pointerId } = e;
    e.preventDefault(); // no text selection while dragging with a mouse
    const step = e.currentTarget.closest('li')!.getBoundingClientRect().height + GAP;
    let origin = e.clientY;

    let pointer: number | null = null; // where the finger is, once it has moved
    let frame = 0;

    const place = (y: number) => {
      let offset = y - origin;
      while (Math.abs(offset) > step / 2 && move(id, Math.sign(offset))) {
        origin += Math.sign(offset) * step;
        offset = y - origin;
      }
      // At either end the row only gives a little, it does not leave the list.
      const index = latest.current.findIndex((i) => i.id === id);
      if (index === 0) offset = Math.max(offset, -GAP);
      if (index === latest.current.length - 1) offset = Math.min(offset, GAP);
      setDragged({ id, offset });
    };
    const follow = (event: globalThis.PointerEvent) => {
      if (event.pointerId !== pointerId) return;
      pointer = event.clientY;
      place(pointer);
    };
    // A finger resting near an edge keeps the page moving: a long list does not fit on screen.
    const scroll = () => {
      frame = requestAnimationFrame(scroll);
      if (pointer === null) return;
      const step = pointer > window.innerHeight - EDGE ? SCROLL_STEP : pointer < EDGE ? -SCROLL_STEP : 0;
      if (!step) return;
      const before = window.scrollY;
      window.scrollBy(0, step);
      const moved = window.scrollY - before;
      if (moved) {
        origin -= moved;
        place(pointer);
      }
    };
    // Listened on the window: reordering moves the handle in the page, which drops a pointer capture.
    const end = (event: globalThis.PointerEvent) => {
      if (event.pointerId !== pointerId) return;
      busy.current = false;
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', follow);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      setDragged(null);
    };
    window.addEventListener('pointermove', follow);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    frame = requestAnimationFrame(scroll);
    setDragged({ id, offset: 0 });
  };

  const key = (id: string) => (e: KeyboardEvent) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    move(id, e.key === 'ArrowUp' ? -1 : 1);
  };

  return (
    <ol className={styles.list} ref={list}>
      {items.map((item, index) => (
        <li key={item.id} className={`${styles.row} ${dragged?.id === item.id ? styles.dragged : ''}`}
          style={dragged?.id === item.id ? { transform: `translateY(${dragged.offset}px) scale(1.03)` } : undefined}>
          <button
            type="button"
            className={styles.handle}
            aria-label={t('move', { name: label(item, index) })}
            onPointerDown={down(item.id)}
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
