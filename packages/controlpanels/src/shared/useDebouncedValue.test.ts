import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDebouncedValue } from './useDebouncedValue';

describe('useDebouncedValue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('returns the first value at once', () => {
    const { result } = renderHook(() => useDebouncedValue('ed', 300));
    expect(result.current).toBe('ed');
  });

  it('returns only the last value, once it stops changing', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebouncedValue(value, 300),
      { initialProps: { value: '' } },
    );
    rerender({ value: 'e' });
    act(() => vi.advanceTimersByTime(200));
    rerender({ value: 'ed' });
    act(() => vi.advanceTimersByTime(200));
    rerender({ value: 'edi' });
    act(() => vi.advanceTimersByTime(299));
    expect(result.current).toBe('');
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe('edi');
  });

  it('waits 300 ms by default', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebouncedValue(value),
      { initialProps: { value: 'a' } },
    );
    rerender({ value: 'b' });
    act(() => vi.advanceTimersByTime(299));
    expect(result.current).toBe('a');
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe('b');
  });

  it('clears the timer when unmounted', () => {
    const setTimeout = vi.spyOn(globalThis, 'setTimeout');
    const clearTimeout = vi.spyOn(globalThis, 'clearTimeout');
    const { rerender, unmount } = renderHook(
      ({ value }) => useDebouncedValue(value, 250),
      { initialProps: { value: 'a' } },
    );
    rerender({ value: 'b' });
    // The hook's pending timer, for the change to 'b'.
    const index = setTimeout.mock.calls
      .map(([, delay]) => delay)
      .lastIndexOf(250);
    const timer = setTimeout.mock.results[index].value;
    expect(clearTimeout).not.toHaveBeenCalledWith(timer);
    unmount();
    expect(clearTimeout).toHaveBeenCalledWith(timer);
  });
});
