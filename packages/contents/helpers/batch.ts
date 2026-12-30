import { HandleCatchedError } from './Errors';

export interface BatchResult<T> {
  ok: T[];
  errors: Array<T & { __error: unknown }>;
}

// Some errors of the backend, such as the one for a locked item, are nested:
// `{ error: { type, message } }`.
export function toItemError(reason: unknown): unknown {
  const { data, ...rest } = (reason ?? {}) as { data?: { error?: unknown } };
  return data?.error && typeof data.error === 'object'
    ? { ...rest, data: data.error }
    : reason;
}

// Runs the same mutation over every item and reports per-item success and
// failure, so one bad item never aborts the rest of the selection.
export async function settleItems<T extends object>(
  items: T[],
  run: (item: T) => Promise<unknown>,
  errorLabel: string,
): Promise<BatchResult<T>> {
  const ok: T[] = [];
  const errors: BatchResult<T>['errors'] = [];
  let responses: PromiseSettledResult<unknown>[] = [];

  try {
    responses = await Promise.allSettled(items.map(run));
  } catch (e) {
    HandleCatchedError(e, errorLabel);
  }

  responses.forEach((response, i) => {
    if (response.status === 'fulfilled') {
      ok.push(items[i]);
    } else {
      errors.push({ ...items[i], __error: toItemError(response.reason) });
    }
  });

  return { ok, errors };
}
