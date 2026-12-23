export interface SettleAllOptions<T> {
  /** How many items run at once. Default 4; values below 1 count as 1. */
  concurrency?: number;
  /**
   * Items with the same key run one after the other, in the order given
   * (e.g. the changes to one group); items with other keys keep running.
   */
  key?: (item: T) => string;
}

export interface SettleAllResult<T, R> {
  /** In the order of `items`. */
  succeeded: Array<{ item: T; value: R }>;
  /** In the order of `items`: what to show, and what "Retry" runs again. */
  failed: Array<{ item: T; error: unknown }>;
}

type Outcome<R> = { ok: true; value: R } | { ok: false; error: unknown };

/**
 * Runs `run` once for each item, at most `concurrency` at a time, and
 * resolves when all have settled. It never rejects and never retries: a
 * failure (also a synchronous throw, or a `key` that throws) is collected
 * and the other items, even those with the same key, still run.
 */
export function settleAll<T, R>(
  items: readonly T[],
  run: (item: T) => Promise<R>,
  options: SettleAllOptions<T> = {},
): Promise<SettleAllResult<T, R>> {
  const limit = Math.max(1, Math.floor(options.concurrency ?? 4) || 1);
  const outcomes = new Array<Outcome<R>>(items.length);
  const keys = new Array<string | number>(items.length);
  const waiting: number[] = [];
  const inFlight = new Set<string | number>();
  let settled = 0;

  return new Promise((resolve) => {
    const finish = () => {
      const result: SettleAllResult<T, R> = { succeeded: [], failed: [] };
      outcomes.forEach((outcome, index) => {
        const item = items[index];
        if (outcome.ok) result.succeeded.push({ item, value: outcome.value });
        else result.failed.push({ item, error: outcome.error });
      });
      resolve(result);
    };

    const pump = () => {
      // Start the first waiting items whose key is free, so a busy key
      // doesn't hold back the others.
      for (let i = 0; i < waiting.length && inFlight.size < limit;) {
        const index = waiting[i];
        const key = keys[index];
        if (inFlight.has(key)) {
          i++;
          continue;
        }
        waiting.splice(i, 1);
        inFlight.add(key);
        Promise.resolve()
          .then(() => run(items[index]))
          .then(
            (value): Outcome<R> => ({ ok: true, value }),
            (error: unknown): Outcome<R> => ({ ok: false, error }),
          )
          .then((outcome) => {
            outcomes[index] = outcome;
            inFlight.delete(key);
            settled++;
            if (settled === items.length) finish();
            else pump();
          });
      }
    };

    items.forEach((item, index) => {
      try {
        // Without `key`, every item is its own key.
        keys[index] = options.key ? options.key(item) : index;
        waiting.push(index);
      } catch (error) {
        // An item whose key can't be computed fails, without running.
        outcomes[index] = { ok: false, error };
        settled++;
      }
    });
    if (settled === items.length) finish();
    else pump();
  });
}
