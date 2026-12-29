import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { expect, it } from 'vitest';
import { SortableList } from './SortableList';

function List() {
  const [items, setItems] = useState([{ id: 'A' }, { id: 'B' }, { id: 'C' }]);
  return <SortableList items={items} onReorder={setItems} label={(i) => i.id} renderItem={(i) => <span>{i.id}</span>} />;
}
const rows = () => screen.getAllByRole('listitem');
const order = () => rows().map((r) => r.textContent!.slice(-1));

// jsdom has no layout: a row is 0 high, so one step is the 10 px gap.
it('makes the dragged row follow the pointer, swapping as it passes a neighbour', () => {
  render(<List />);
  const handle = screen.getByRole('button', { name: /Déplacer A/ });
  fireEvent.pointerDown(handle, { clientY: 100, button: 0 });
  fireEvent.pointerMove(window, { clientY: 104 });
  expect(rows()[0].style.transform).toContain('translateY(4px)');
  expect(order()).toEqual(['A', 'B', 'C']);

  fireEvent.pointerMove(window, { clientY: 108 });
  expect(order()).toEqual(['B', 'A', 'C']);
  expect(rows()[1].style.transform).toContain('translateY(-2px)');

  // several rows in a single movement
  fireEvent.pointerMove(window, { clientY: 120 });
  expect(order()).toEqual(['B', 'C', 'A']);

  fireEvent.pointerUp(window);
  expect(rows()[2].style.transform).toBe('');
});
