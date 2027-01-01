import type { LockResult } from '../../routes/api/lock';

/** The seconds a lock lasts, if the backend doesn't say it. */
const DEFAULT_TIMEOUT = 600;
/**
 * The most seconds to count on. The lock of an item with a working copy never
 * ends, and browsers fire a timer that is too long at once.
 */
const MAX_TIMEOUT = 3600;

const lockUrl = (path: string) => `/@lock${path === '/' ? '' : path}`;

/** Locks the item, or renews the lock. `force` takes it from another user. */
export async function requestLock(
  path: string,
  { force = false }: { force?: boolean } = {},
): Promise<LockResult> {
  const response = await fetch(lockUrl(path), {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ force }),
  });
  if (!response.ok) throw new Error(`Locking failed: ${response.status}`);
  return response.json();
}

const releaseLock = (path: string) =>
  fetch(lockUrl(path), {
    method: 'DELETE',
    // The browser finishes the request after the page is gone.
    keepalive: true,
  })
    // The browser keeps a request open until its answer is read.
    .then((response) => response.text())
    .catch(() => undefined);

// An editor that closes and another one that opens may lock the same item, so
// all of them wait for each other's requests.
let queue: Promise<unknown> = Promise.resolve();
const enqueue = <T>(task: () => Promise<T>) => {
  const result = queue.then(task);
  queue = result.catch(() => undefined);
  return result;
};

/**
 * Keeps an item locked while its editor is open: it renews the lock at half
 * of its time, and when the page is shown or focused again, since the timers
 * of a page stop while the computer sleeps.
 */
export function startContentLock(
  path: string,
  onResult: (result: LockResult) => void,
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let checking: Promise<void> | undefined;
  let mayHoldLock = false;
  let releasedByPage = false;
  const abort = new AbortController();
  const { signal } = abort;

  const run = async (force: boolean) => {
    if (signal.aborted) return;
    clearTimeout(timer);
    let timeout = DEFAULT_TIMEOUT;
    try {
      mayHoldLock = true;
      const result = await requestLock(path, { force });
      mayHoldLock = result.held;
      timeout = Math.min(result.timeout || timeout, MAX_TIMEOUT);
      if (!signal.aborted) onResult(result);
    } catch {
      // The network failed, or the session is over: try again later.
    }
    if (!signal.aborted) timer = setTimeout(check, (timeout / 2) * 1000);
  };

  /** Looks after the lock now. Calls at the same time share one request. */
  function check() {
    releasedByPage = false;
    checking ??= enqueue(() => run(false)).finally(() => {
      checking = undefined;
    });
    return checking;
  }

  const checkIfVisible = () => {
    if (!document.hidden) void check();
  };
  window.addEventListener('focus', checkIfVisible, { signal });
  window.addEventListener('online', checkIfVisible, { signal });
  document.addEventListener('visibilitychange', checkIfVisible, { signal });
  window.addEventListener(
    'pageshow',
    // The browser brought the page back, after `pagehide` released the lock.
    () => releasedByPage && void check(),
    { signal },
  );
  window.addEventListener(
    'pagehide',
    () => {
      clearTimeout(timer);
      if (!mayHoldLock) return;
      mayHoldLock = false;
      releasedByPage = true;
      void releaseLock(path);
    },
    { signal },
  );
  void check();

  return {
    check,
    /** Takes the lock from another user. */
    takeOver: () => enqueue(() => run(true)),
    stop: () => {
      abort.abort();
      clearTimeout(timer);
      void enqueue(async () => {
        if (mayHoldLock) await releaseLock(path);
      });
    },
  };
}
