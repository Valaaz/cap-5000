import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useBackClose } from './useBackClose';

const back = () => act(() => { window.dispatchEvent(new PopStateEvent('popstate')); });

describe('useBackClose', () => {
  it('closes on the Android back button, only while open', () => {
    const close = vi.fn();
    const { rerender } = renderHook(({ open }) => useBackClose(open, close), { initialProps: { open: false } });
    back();
    expect(close).not.toHaveBeenCalled();
    rerender({ open: true });
    back();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('closes only the last opened layer', () => {
    const screen = vi.fn();
    const sheet = vi.fn();
    renderHook(() => useBackClose(true, screen));
    renderHook(() => useBackClose(true, sheet));
    back();
    expect(sheet).toHaveBeenCalledTimes(1);
    expect(screen).not.toHaveBeenCalled();
  });
});

it('closes nothing on "forward", and goes back where the screen is', async () => {
  // Let the rewinds of the tests above finish.
  await new Promise((done) => setTimeout(done, 50));
  const go = vi.spyOn(history, 'go').mockImplementation(() => {});
  const close = vi.fn();
  renderHook(() => useBackClose(true, close));
  act(() => { window.dispatchEvent(new PopStateEvent('popstate', { state: { depth: 50 } })); });
  expect(close).not.toHaveBeenCalled();
  expect(go.mock.calls[0][0]).toBeLessThan(0);
  go.mockRestore();
});

it('drops the history entries left by the page before a reload', async () => {
  history.replaceState({ depth: 2 }, '');
  const go = vi.spyOn(history, 'go').mockImplementation(() => {});
  vi.resetModules();
  await import('./useBackClose');
  expect(go).toHaveBeenCalledWith(-2);
  go.mockRestore();
  history.replaceState(null, '');
});
