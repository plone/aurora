import type { PropsWithChildren } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';

import {
  PlateHostProvider,
  useHostInsets,
  type HostInsets,
} from './plate-host-context';

describe('useHostInsets', () => {
  it('follows the panels of the host while active', () => {
    let report: (insets: HostInsets) => void = () => {};
    const stop = vi.fn();
    const observeInsets = vi.fn((onChange: typeof report) => {
      report = onChange;
      onChange({ left: 80, right: 0 });
      return stop;
    });
    const host = { observeInsets };
    const { result, rerender } = renderHook(
      ({ active }) => useHostInsets(active),
      {
        initialProps: { active: false },
        wrapper: ({ children }: PropsWithChildren) => (
          <PlateHostProvider value={host}>{children}</PlateHostProvider>
        ),
      },
    );
    expect(result.current).toEqual({ left: 0, right: 0 });
    expect(observeInsets).not.toHaveBeenCalled();

    rerender({ active: true });
    expect(result.current).toEqual({ left: 80, right: 0 });
    act(() => report({ left: 80, right: 375 }));
    expect(result.current).toEqual({ left: 80, right: 375 });
    const before = result.current;
    act(() => report({ left: 80, right: 375 }));
    expect(result.current).toBe(before);

    rerender({ active: false });
    expect(stop).toHaveBeenCalledOnce();
  });

  it('has none without a host', () => {
    const { result } = renderHook(() => useHostInsets(true));
    expect(result.current).toEqual({ left: 0, right: 0 });
  });
});
