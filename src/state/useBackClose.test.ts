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
