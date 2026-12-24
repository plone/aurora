import { act, renderHook } from '@testing-library/react';
import { useMediaQuery } from './useMediaQuery';

afterEach(() => vi.unstubAllGlobals());

describe('useMediaQuery', () => {
  it('is false without matchMedia', () => {
    vi.stubGlobal('matchMedia', undefined);
    const { result } = renderHook(() => useMediaQuery('(max-width: 1px)'));
    expect(result.current).toBe(false);
  });

  it('follows the query, and stops listening on unmount', () => {
    const listeners = new Set<() => void>();
    const media = {
      matches: true,
      addEventListener: (_: string, listener: () => void) =>
        listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) =>
        listeners.delete(listener),
    };
    vi.stubGlobal('matchMedia', () => media);
    const { result, unmount } = renderHook(() =>
      useMediaQuery('(max-width: 1px)'),
    );
    expect(result.current).toBe(true);
    media.matches = false;
    act(() => listeners.forEach((listener) => listener()));
    expect(result.current).toBe(false);
    unmount();
    expect(listeners.size).toBe(0);
  });
});
