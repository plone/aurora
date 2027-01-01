import { useEffect, useEffectEvent, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useRouteLoaderData } from 'react-router';
import type { RootLoaderData } from '@plone/types';
import config from '@plone/registry';

const RENEW_URL = '/@login-renew';
const CHANNEL = 'plone-session';
/** How long to wait after a failure that may be temporary. */
const RETRY_DELAY = 60_000;
/** How long another tab's new cookie may take, before a 401 counts. */
const UNAUTHORIZED_DELAY = 2_000;
/** Browsers fire a longer timeout at once. */
const MAX_TIMEOUT = 2 ** 31 - 1;

/** When the session ends. `null` if it never does. */
type SessionEnd = { expiresIn: number | null; expiresAt: number | null };

type SessionRenewalOptions = {
  /** The session is over: the backend refuses to renew it. */
  onEnded: () => void;
  /** The session goes on, eg. after logging in again in another tab. */
  onRenewed: () => void;
};

/**
 * Renews the session while the page is open, at half of the time it has left.
 * The timers of a page stop while the computer sleeps, so it also checks when
 * the page is shown or focused again, or is back online.
 *
 * Tabs share the cookie. They tell each other when they renew it, and only
 * one at a time does, where the browser has locks (in a secure context).
 */
export function startSessionRenewal({
  onEnded,
  onRenewed,
}: SessionRenewalOptions) {
  let expiresAt = Infinity;
  let renewAt = Infinity;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let current: SessionEnd['expiresAt'] | undefined;
  let ended = false;
  let renewing = false;
  const abort = new AbortController();
  const { signal } = abort;

  const schedule = (at: number) => {
    renewAt = at;
    clearTimeout(timer);
    if (signal.aborted || at === Infinity) return;
    timer = setTimeout(
      check,
      Math.min(Math.max(at - Date.now(), 0), MAX_TIMEOUT),
    );
  };

  /** Starts over with a new token. */
  const startOver = (session: SessionEnd) => {
    const { expiresIn } = session;
    current = session.expiresAt;
    const left = expiresIn === null ? Infinity : expiresIn * 1000;
    expiresAt = Date.now() + left;
    schedule(Date.now() + left / 2);
    if (ended) {
      ended = false;
      onRenewed();
    }
  };

  /**
   * Takes the session that a navigation brings. With the same token, the time
   * of the renewal stays: starting over each time would put it off.
   */
  const update = (session: SessionEnd) => {
    if (session.expiresAt !== current) startOver(session);
  };

  const post = () =>
    fetch(RENEW_URL, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      signal,
    });

  const renew = async () => {
    const dueAt = renewAt;
    const run = async () => {
      // Another tab renewed it while this one waited for the lock.
      if (!ended && renewAt !== dueAt) return;

      let response = await post();
      if (response.status === 401 && !ended) {
        await new Promise((resolve) => setTimeout(resolve, UNAUTHORIZED_DELAY));
        response = await post();
      }

      if (response.ok) {
        const session = await response.json();
        startOver(session);
        channel?.postMessage(session);
      } else if (response.status === 401) {
        schedule(Infinity);
        if (!ended) {
          ended = true;
          onEnded();
        }
      } else if (response.status >= 500 && response.status !== 501) {
        schedule(Date.now() + RETRY_DELAY);
      } else {
        // The backend can't renew sessions: look again when this one is over.
        schedule(Math.max(expiresAt, Date.now() + RETRY_DELAY));
      }
    };

    renewing = true;
    try {
      await (navigator.locks
        ? navigator.locks.request(CHANNEL, { signal }, run)
        : run());
    } catch {
      // The network failed, or the renewal was stopped.
      if (!ended) schedule(Date.now() + RETRY_DELAY);
    } finally {
      renewing = false;
    }
  };

  function check() {
    if (renewing || signal.aborted) return;
    if (ended || Date.now() >= renewAt) void renew();
    else schedule(renewAt);
  }

  const channel =
    'BroadcastChannel' in window ? new BroadcastChannel(CHANNEL) : undefined;
  channel?.addEventListener('message', ({ data }) => startOver(data), {
    signal,
  });
  for (const event of ['focus', 'pageshow', 'online']) {
    window.addEventListener(event, check, { signal });
  }
  document.addEventListener(
    'visibilitychange',
    () => {
      if (!document.hidden) check();
    },
    { signal },
  );

  return {
    update,
    stop: () => {
      abort.abort();
      clearTimeout(timer);
      channel?.close();
    },
  };
}

const toast = (name: 'show' | 'close') =>
  config.getUtility({ name, type: 'toast' }).method;

/**
 * Keeps the user logged in while the page is open, for the layout of an app.
 * If the session ends anyway, the CMS UI's views say so and stay open, with
 * what they hold.
 */
export function useSessionRenewal() {
  const session = useRouteLoaderData<RootLoaderData>('root')?.session;
  const { t } = useTranslation();
  const renewal = useRef<ReturnType<typeof startSessionRenewal>>(undefined);
  const notice = useRef<string | undefined>(undefined);
  const isActive = !!session;

  const closeNotice = () => {
    if (notice.current) toast('close')?.(notice.current);
    notice.current = undefined;
  };

  const showNotice = useEffectEvent(() => {
    // The public pages have no toasts, and nothing to lose.
    if (!window.location.pathname.startsWith('/@@')) return;
    notice.current = toast('show')?.(
      {
        title: t('layout.session.endedTitle'),
        description: t('layout.session.endedDescription'),
        className: 'error',
        action: {
          label: t('layout.session.login'),
          onAction: () => window.open('/login', '_blank'),
        },
      },
      // Until it's closed.
      { timeout: 0 },
    );
  });

  useEffect(() => {
    if (!isActive) return;
    renewal.current = startSessionRenewal({
      onEnded: showNotice,
      onRenewed: closeNotice,
    });
    return () => {
      renewal.current?.stop();
      renewal.current = undefined;
      closeNotice();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `showNotice` is an effect event
  }, [isActive]);

  // Each navigation brings the session.
  useEffect(() => {
    if (session) renewal.current?.update(session);
  }, [session]);
}
