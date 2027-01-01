import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import config from '@plone/registry';
import { startSessionRenewal, useSessionRenewal } from './useSessionRenewal';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const rootData = vi.hoisted(() => ({ current: undefined as unknown }));
vi.mock('react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router')>()),
  useRouteLoaderData: () => rootData.current,
}));

const HOUR = 3600;
const MINUTE = 60_000;

const answer = (status: number, body: unknown = {}) =>
  Promise.resolve(Response.json(body, { status }));

describe('session renewal', () => {
  const fetchMock = vi.fn();
  const onEnded = vi.fn();
  const onRenewed = vi.fn();
  const running: Array<ReturnType<typeof startSessionRenewal>> = [];

  const start = (expiresIn: number) => {
    const renewal = startSessionRenewal({ onEnded, onRenewed });
    renewal.update({ expiresIn, expiresAt: expiresIn });
    running.push(renewal);
    return renewal;
  };
  const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  const focus = async () => {
    window.dispatchEvent(new Event('focus'));
    await advance(0);
  };

  beforeEach(() => {
    vi.useFakeTimers();
    // Without other tabs, unless a test adds the channel.
    vi.stubGlobal('BroadcastChannel', undefined);
    Reflect.deleteProperty(window, 'BroadcastChannel');
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockImplementation(() => answer(200, { expiresIn: HOUR }));
  });

  afterEach(() => {
    running.splice(0).forEach((renewal) => renewal.stop());
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.resetAllMocks();
  });

  it('renews at half of the time left, again and again', async () => {
    start(HOUR);
    await advance(29 * MINUTE);
    expect(fetchMock).not.toHaveBeenCalled();
    await advance(MINUTE);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      '/@login-renew',
      expect.objectContaining({ method: 'POST' }),
    );
    await advance(30 * MINUTE);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(onEnded).not.toHaveBeenCalled();
  });

  it('keeps the time of the renewal while the token is the same', async () => {
    const renewal = start(12 * HOUR);
    // Each navigation brings the time that is left.
    await advance(300 * MINUTE);
    renewal.update({ expiresIn: 7 * HOUR, expiresAt: 12 * HOUR });
    await advance(59 * MINUTE);
    renewal.update({ expiresIn: 6 * HOUR + 60, expiresAt: 12 * HOUR });
    expect(fetchMock).not.toHaveBeenCalled();
    await advance(MINUTE);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('starts over with the token of a new login', async () => {
    const renewal = start(HOUR);
    await advance(20 * MINUTE);
    renewal.update({ expiresIn: HOUR, expiresAt: HOUR + 1200 });
    await advance(29 * MINUTE);
    expect(fetchMock).not.toHaveBeenCalled();
    await advance(MINUTE);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('stays ended when a navigation brings the refused token', async () => {
    fetchMock.mockImplementation(() => answer(401));
    const renewal = start(HOUR);
    await advance(30 * MINUTE + 3000);
    expect(onEnded).toHaveBeenCalledTimes(1);
    renewal.update({ expiresIn: 1700, expiresAt: HOUR });
    expect(onRenewed).not.toHaveBeenCalled();
  });

  it('renews when the page is focused after the computer slept', async () => {
    start(HOUR);
    await focus();
    expect(fetchMock).not.toHaveBeenCalled();
    // The clock goes on while the timers stand still.
    vi.setSystemTime(Date.now() + 45 * MINUTE);
    await focus();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('waits for a session longer than the longest timeout', async () => {
    start(60 * 24 * HOUR);
    await advance(29 * 24 * 60 * MINUTE);
    expect(fetchMock).not.toHaveBeenCalled();
    await advance(24 * 60 * MINUTE);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('stops for a session that never ends', async () => {
    fetchMock.mockImplementation(() => answer(200, { expiresIn: null }));
    start(HOUR);
    await advance(300 * MINUTE);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('tries again after a network or server error', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    fetchMock.mockImplementationOnce(() => answer(503));
    start(HOUR);
    await advance(30 * MINUTE);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await advance(MINUTE);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await advance(MINUTE);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    await advance(29 * MINUTE);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(onEnded).not.toHaveBeenCalled();
  });

  it('gives another tab a moment to renew before it takes a 401', async () => {
    fetchMock.mockImplementationOnce(() => answer(401));
    start(HOUR);
    await advance(30 * MINUTE + 3000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(onEnded).not.toHaveBeenCalled();
  });

  it('says once that the session is over, and goes on after a new login', async () => {
    fetchMock.mockImplementation(() => answer(401));
    start(HOUR);
    await advance(30 * MINUTE + 3000);
    expect(onEnded).toHaveBeenCalledTimes(1);

    // No more requests until the user comes back to the page.
    const calls = fetchMock.mock.calls.length;
    await advance(120 * MINUTE);
    expect(fetchMock).toHaveBeenCalledTimes(calls);
    await focus();
    expect(onEnded).toHaveBeenCalledTimes(1);
    expect(onRenewed).not.toHaveBeenCalled();

    fetchMock.mockImplementation(() => answer(200, { expiresIn: HOUR }));
    await focus();
    expect(onRenewed).toHaveBeenCalledTimes(1);
  });

  it('does not insist with a backend that cannot renew', async () => {
    fetchMock.mockImplementation(() => answer(404));
    start(HOUR);
    await advance(59 * MINUTE);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await advance(MINUTE);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('follows the renewal of another tab', async () => {
    const channels: FakeChannel[] = [];
    class FakeChannel extends EventTarget {
      constructor() {
        super();
        channels.push(this);
      }
      postMessage(data: unknown) {
        for (const channel of channels) {
          if (channel !== this) {
            channel.dispatchEvent(new MessageEvent('message', { data }));
          }
        }
      }
      close() {}
    }
    vi.stubGlobal('BroadcastChannel', FakeChannel);

    start(HOUR);
    await advance(MINUTE);
    start(HOUR);
    await advance(29 * MINUTE);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    // The second tab was due a minute later.
    await advance(5 * MINUTE);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does nothing once stopped', async () => {
    const renewal = start(HOUR);
    renewal.stop();
    await advance(120 * MINUTE);
    await focus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  describe('useSessionRenewal', () => {
    const show = vi.fn();
    const close = vi.fn();
    const Page = ({ expiresIn }: { expiresIn?: number }) => {
      rootData.current = expiresIn
        ? { session: { expiresIn, expiresAt: expiresIn } }
        : {};
      useSessionRenewal();
      return null;
    };

    beforeEach(() => {
      show.mockReturnValue('toast-1');
      config.registerUtility({ name: 'show', type: 'toast', method: show });
      config.registerUtility({ name: 'close', type: 'toast', method: close });
      fetchMock.mockImplementation(() => answer(401));
    });

    afterEach(() => window.history.replaceState(null, '', '/'));

    it('shows a notice that stays in a CMS UI view', async () => {
      window.history.replaceState(null, '', '/@@edit/page');
      const { unmount } = render(<Page expiresIn={HOUR} />);
      await act(() => advance(30 * MINUTE + 3000));
      expect(show).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'layout.session.endedTitle' }),
        { timeout: 0 },
      );

      fetchMock.mockImplementation(() => answer(200, { expiresIn: HOUR }));
      await act(focus);
      expect(close).toHaveBeenCalledWith('toast-1');
      unmount();
    });

    it('shows nothing in a public page', async () => {
      const { unmount } = render(<Page expiresIn={HOUR} />);
      await act(() => advance(30 * MINUTE + 3000));
      expect(fetchMock).toHaveBeenCalled();
      expect(show).not.toHaveBeenCalled();
      unmount();
    });

    it('sends nothing for an anonymous visitor', async () => {
      const { unmount } = render(<Page />);
      await act(() => advance(300 * MINUTE));
      expect(fetchMock).not.toHaveBeenCalled();
      unmount();
    });
  });
});
