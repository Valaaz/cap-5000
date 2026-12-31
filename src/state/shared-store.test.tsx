import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { emptyStore, saveStore } from '../data/storage';
import { game } from '../domain/test-helpers';
import { useStore } from './useStore';

const played = (id: string) => ({ ...game(['Léa', 'Paul'], ['Léa', 800]), id, updatedAt: Date.now() });

it('keeps the games of a room in the past games once they are over', () => {
  saveStore(localStorage, { ...emptyStore(), current: played('local') });
  const { result } = renderHook(() => useStore());
  const ids = () => result.current.store.archive.map((g) => g.id);
  act(() => result.current.enterRoom('K7QM', true));
  expect(result.current.store.current).toBeNull();
  expect(result.current.store.room).toEqual({ code: 'K7QM' });
  expect(result.current.store.hosted).toMatchObject([{ code: 'K7QM' }]);
  act(() => result.current.seeGame(played('first'), false));
  expect(ids()).toEqual(['local']);
  act(() => result.current.seeGame({ ...played('second'), actions: [] }, false));
  expect(ids()).toEqual(['local', 'first']);
  act(() => result.current.seeGame(played('second'), false));
  act(() => result.current.seeGame(played('second'), true));
  act(() => result.current.leaveRoom());
  expect(ids()).toEqual(['local', 'first', 'second']);
  expect(result.current.store.room).toBeUndefined();
});

it('leaves the room when a local game starts', () => {
  const { result } = renderHook(() => useStore());
  act(() => result.current.enterRoom('K7QM', false));
  act(() => result.current.seeGame(played('first'), false));
  act(() => result.current.startGame(['A', 'B'], { target: 5000, opening: 750 }));
  expect(result.current.store.room).toBeUndefined();
  expect(result.current.store.archive.map((g) => g.id)).toEqual(['first']);
});
