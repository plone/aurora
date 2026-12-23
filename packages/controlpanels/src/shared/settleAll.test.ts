import { describe, expect, it, vi } from 'vitest';
import { settleAll } from './settleAll';

/** A promise to settle from the test. */
function deferred<T = void>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Lets the queued promise callbacks run. */
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * A `run` whose calls wait until the test settles them, and which records
 * which items started and how many ran at once.
 */
function controlledRun<T>() {
  const pending = new Map<T, ReturnType<typeof deferred<string>>>();
  const started: T[] = [];
  let running = 0;
  let maxRunning = 0;
  const run = vi.fn((item: T) => {
    const call = deferred<string>();
    pending.set(item, call);
    started.push(item);
    running++;
    maxRunning = Math.max(maxRunning, running);
    return call.promise.finally(() => {
      running--;
    });
  });
  return {
    run,
    started,
    maxRunning: () => maxRunning,
    resolve: async (item: T) => {
      pending.get(item)!.resolve(`done ${String(item)}`);
      await flush();
    },
    reject: async (item: T, error: unknown) => {
      pending.get(item)!.reject(error);
      await flush();
    },
  };
}

describe('settleAll', () => {
  it('runs every item once and keeps the order of the items', async () => {
    const delays = [30, 10, 20, 0];
    const run = vi.fn(
      (delay: number) =>
        new Promise<string>((resolve) =>
          setTimeout(() => resolve(`after ${delay}`), delay),
        ),
    );
    const result = await settleAll(delays, run);
    expect(run).toHaveBeenCalledTimes(4);
    expect(result).toEqual({
      succeeded: delays.map((delay) => ({
        item: delay,
        value: `after ${delay}`,
      })),
      failed: [],
    });
  });

  it('runs at most `concurrency` items at once, 4 by default', async () => {
    const items = Array.from({ length: 10 }, (_, index) => index);
    const fourAtOnce = controlledRun<number>();
    const done = settleAll(items, fourAtOnce.run);
    await flush();
    expect(fourAtOnce.started).toEqual([0, 1, 2, 3]);
    for (const item of items) await fourAtOnce.resolve(item);
    await done;
    expect(fourAtOnce.maxRunning()).toBe(4);

    const twoAtOnce = controlledRun<number>();
    const doneTwo = settleAll(items, twoAtOnce.run, { concurrency: 2 });
    await flush();
    expect(twoAtOnce.started).toEqual([0, 1]);
    await twoAtOnce.resolve(1);
    expect(twoAtOnce.started).toEqual([0, 1, 2]);
    for (const item of items) await twoAtOnce.resolve(item);
    await doneTwo;
    expect(twoAtOnce.maxRunning()).toBe(2);
  });

  it('runs items with the same key one at a time, in order', async () => {
    const items = ['a1', 'b1', 'a2', 'a3', 'b2'];
    const calls = controlledRun<string>();
    const done = settleAll(items, calls.run, { key: (item) => item[0] });
    await flush();
    // Different keys run in parallel.
    expect(calls.started).toEqual(['a1', 'b1']);
    await calls.resolve('a1');
    expect(calls.started).toEqual(['a1', 'b1', 'a2']);
    await calls.resolve('b1');
    expect(calls.started).toEqual(['a1', 'b1', 'a2', 'b2']);
    await calls.resolve('a2');
    expect(calls.started).toEqual(['a1', 'b1', 'a2', 'b2', 'a3']);
    await calls.resolve('a3');
    await calls.resolve('b2');
    expect((await done).succeeded.map(({ item }) => item)).toEqual(items);
  });

  it("doesn't let a busy key hold back the other keys", async () => {
    const items = ['a1', 'a2', 'a3', 'b1'];
    const calls = controlledRun<string>();
    const done = settleAll(items, calls.run, {
      concurrency: 2,
      key: (item) => item[0],
    });
    await flush();
    expect(calls.started).toEqual(['a1', 'b1']);
    for (const item of items) await calls.resolve(item);
    expect((await done).failed).toEqual([]);
  });

  it('collects the failures, so they can be run again', async () => {
    const items = Array.from({ length: 10 }, (_, index) => index);
    const failing = new Set([3, 7]);
    const run = vi.fn(async (item: number) => {
      if (failing.has(item)) throw new Error(`Failed ${item}`);
      return item * 2;
    });
    const result = await settleAll(items, run);
    expect(result.succeeded).toHaveLength(8);
    expect(result.failed).toEqual([
      { item: 3, error: new Error('Failed 3') },
      { item: 7, error: new Error('Failed 7') },
    ]);

    failing.clear();
    run.mockClear();
    const retry = await settleAll(
      result.failed.map(({ item }) => item),
      run,
    );
    expect(run.mock.calls.map(([item]) => item)).toEqual([3, 7]);
    expect(retry).toEqual({
      succeeded: [
        { item: 3, value: 6 },
        { item: 7, value: 14 },
      ],
      failed: [],
    });
  });

  it('keeps running the same key after a failure, and never retries', async () => {
    const run = vi.fn(async (item: string) => {
      if (item === 'a1') throw new Error('No');
      return item;
    });
    const result = await settleAll(['a1', 'a2', 'a3'], run, {
      key: () => 'a',
    });
    expect(run.mock.calls.map(([item]) => item)).toEqual(['a1', 'a2', 'a3']);
    expect(result.failed.map(({ item }) => item)).toEqual(['a1']);
    expect(result.succeeded.map(({ item }) => item)).toEqual(['a2', 'a3']);
  });

  it('counts a synchronous throw as a failure', async () => {
    const error = new Error('Thrown');
    const result = await settleAll([1, 2], (item) => {
      if (item === 1) throw error;
      return Promise.resolve(item);
    });
    expect(result).toEqual({
      succeeded: [{ item: 2, value: 2 }],
      failed: [{ item: 1, error }],
    });
  });

  it('counts an item whose key throws as a failure', async () => {
    const error = new TypeError('No group');
    const run = vi.fn(async (item: { group?: string }) => item.group);
    const items = [{ group: 'a' }, {}, { group: 'b' }];
    const settling = settleAll(items, run, {
      key: (item) => {
        if (!item.group) throw error;
        return item.group;
      },
    });
    await expect(settling).resolves.toEqual({
      succeeded: [
        { item: items[0], value: 'a' },
        { item: items[2], value: 'b' },
      ],
      failed: [{ item: items[1], error }],
    });
    expect(run).toHaveBeenCalledTimes(2);
    // Every key throws: nothing runs, and it still resolves.
    const never = vi.fn(async (item: number) => item);
    expect(
      await settleAll([1, 2], never, {
        key: () => {
          throw error;
        },
      }),
    ).toEqual({
      succeeded: [],
      failed: [
        { item: 1, error },
        { item: 2, error },
      ],
    });
    expect(never).not.toHaveBeenCalled();
  });

  it('resolves at once without items', async () => {
    const run = vi.fn(async () => 'never');
    expect(await settleAll([], run)).toEqual({ succeeded: [], failed: [] });
    expect(run).not.toHaveBeenCalled();
  });

  it('runs one at a time with a concurrency below 1', async () => {
    const calls = controlledRun<number>();
    const done = settleAll([1, 2, 3], calls.run, { concurrency: 0 });
    await flush();
    expect(calls.started).toEqual([1]);
    await calls.resolve(1);
    expect(calls.started).toEqual([1, 2]);
    await calls.resolve(2);
    await calls.resolve(3);
    expect((await done).succeeded).toHaveLength(3);
    expect(calls.maxRunning()).toBe(1);
  });
});
