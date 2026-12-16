import { act, renderHook, waitFor } from '@testing-library/react';
import type { SetStateAction } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useDriverData } from './useDriverData';

// Records every state update, so a test can tell whether the hook still
// updates its state after unmounting.
const stateUpdates = vi.hoisted((): unknown[] => []);
vi.mock('react', async (importOriginal) => {
  const react = await importOriginal<typeof import('react')>();
  const useState = <S,>(initial?: S | (() => S)) => {
    const [state, setState] = react.useState(initial);
    return [
      state,
      (update: SetStateAction<S | undefined>) => {
        stateUpdates.push(update);
        setState(update);
      },
    ] as const;
  };
  return { ...react, useState };
});

/** A promise to settle from the test. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('useDriverData', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads on mount', async () => {
    const answer = deferred<string[]>();
    const load = () => answer.promise;
    const { result } = renderHook(() => useDriverData(load));
    expect(result.current.isLoading).toBe(true);
    expect(result.current.data).toBeUndefined();
    await act(async () => answer.resolve(['Event']));
    expect(result.current).toMatchObject({
      data: ['Event'],
      error: undefined,
      isLoading: false,
    });
  });

  it('keeps the error, until a reload succeeds', async () => {
    const load = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('Forbidden'))
      .mockRejectedValueOnce('Gone')
      .mockResolvedValueOnce('ok');
    const { result } = renderHook(() => useDriverData(load));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toEqual(new Error('Forbidden'));

    await act(() => result.current.reload());
    // A reason that isn't an `Error` becomes one.
    expect(result.current.error).toBeInstanceOf(Error);
    expect(result.current.error?.message).toBe('Gone');

    await act(() => result.current.reload());
    expect(result.current.error).toBeUndefined();
    expect(result.current.data).toBe('ok');
  });

  it('keeps the current data while reloading', async () => {
    const second = deferred<string>();
    const load = vi
      .fn<() => Promise<string>>()
      .mockResolvedValueOnce('first')
      .mockReturnValueOnce(second.promise);
    const { result } = renderHook(() => useDriverData(load));
    await waitFor(() => expect(result.current.data).toBe('first'));

    let reloading: Promise<void> | undefined;
    act(() => {
      reloading = result.current.reload();
    });
    expect(result.current.isLoading).toBe(true);
    expect(result.current.data).toBe('first');

    await act(async () => {
      second.resolve('second');
      await reloading;
    });
    expect(result.current).toMatchObject({ data: 'second', isLoading: false });
  });

  it("drops the previous search's answer when it arrives last", async () => {
    const answers = {
      ed: deferred<string[]>(),
      editor: deferred<string[]>(),
    };
    const loads = {
      ed: () => answers.ed.promise,
      editor: () => answers.editor.promise,
    };
    const { result, rerender } = renderHook(({ load }) => useDriverData(load), {
      initialProps: { load: loads.ed },
    });
    rerender({ load: loads.editor });

    await act(async () => answers.editor.resolve(['editor']));
    expect(result.current).toMatchObject({
      data: ['editor'],
      isLoading: false,
    });

    await act(async () => answers.ed.resolve(['ed', 'editor', 'educator']));
    expect(result.current).toMatchObject({
      data: ['editor'],
      isLoading: false,
    });
  });

  it('drops the answer of an earlier reload that arrives last', async () => {
    const first = deferred<string>();
    const second = deferred<string>();
    const load = vi
      .fn<() => Promise<string>>()
      .mockResolvedValueOnce('mount')
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    const { result } = renderHook(() => useDriverData(load));
    await waitFor(() => expect(result.current.data).toBe('mount'));

    act(() => {
      void result.current.reload();
      void result.current.reload();
    });
    await act(async () => second.resolve('second'));
    expect(result.current).toMatchObject({ data: 'second', isLoading: false });
    await act(async () => first.resolve('first'));
    expect(result.current).toMatchObject({ data: 'second', isLoading: false });
  });

  it('ignores an answer that arrives after unmounting', async () => {
    // React 18+ no longer warns about updates after unmounting, and
    // `result.current` stops changing, so watch the state setters instead.
    const answer = deferred<string>();
    const load = () => answer.promise;
    const { unmount } = renderHook(() => useDriverData(load));
    unmount();
    stateUpdates.length = 0;
    await act(async () => answer.resolve('late'));
    expect(stateUpdates).toEqual([]);
  });

  it('replaces the data locally', async () => {
    const load = () => Promise.resolve(['Event']);
    const { result } = renderHook(() => useDriverData(load));
    await waitFor(() => expect(result.current.data).toEqual(['Event']));
    act(() => result.current.setData((data) => [...(data ?? []), 'News']));
    expect(result.current.data).toEqual(['Event', 'News']);
  });
});
