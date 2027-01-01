import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { createRoutesStub } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import config from '@plone/registry';
import type { LockHolder } from '@plone/layout/helpers';
import type { LockResult } from '../../routes/api/lock';
import ContentLock, { useReportLock } from './ContentLock';

const jane: LockHolder = {
  name: 'Jane Doe',
  date: '2026-12-30T10:00:00+00:00',
  stealable: true,
};
const held: LockResult = { held: true, holder: null, timeout: 600 };
const taken: LockResult = { held: false, holder: jane };

const show = vi.fn((..._args: any[]) => 'toast');
const close = vi.fn();
let answer: LockResult;
const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) =>
  Response.json(answer),
);
const requests = () =>
  fetchMock.mock.calls.map(([url, init]) => `${init?.method} ${url}`);

function Editor() {
  const report = useReportLock();
  return (
    <>
      <input aria-label="Title" />
      <button onClick={report}>Report</button>
    </>
  );
}

function renderLock({
  loadHolder = () => null as LockHolder | null,
  lockable = true,
} = {}) {
  const Stub = createRoutesStub([
    {
      path: '/',
      loader: () => ({ holder: loadHolder() }),
      HydrateFallback: () => null,
      Component: ({ loaderData }: any) => (
        <ContentLock
          path="/my-page"
          title="My page"
          lockable={lockable}
          holder={loaderData.holder}
        >
          <Editor />
        </ContentLock>
      ),
    },
  ]);
  return render(<Stub />);
}

const focusWindow = () =>
  act(async () => {
    window.dispatchEvent(new Event('focus'));
  });

beforeEach(() => {
  answer = held;
  vi.stubGlobal('fetch', fetchMock);
  config.registerUtility({ name: 'show', type: 'toast', method: show });
  config.registerUtility({ name: 'close', type: 'toast', method: close });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('ContentLock', () => {
  it('locks the item while the editor is open, and releases it', async () => {
    const { unmount } = renderLock();
    await screen.findByLabelText('Title');
    await waitFor(() => expect(requests()).toEqual(['POST /@lock/my-page']));
    // Let the answer arrive.
    await act(async () => {});

    unmount();
    await waitFor(() =>
      expect(requests()).toEqual([
        'POST /@lock/my-page',
        'DELETE /@lock/my-page',
      ]),
    );
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ keepalive: true });
    expect(show).not.toHaveBeenCalled();
  });

  it('renews the lock before it ends', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderLock();
    await screen.findByLabelText('Title');
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await act(() => vi.advanceTimersByTimeAsync(290_000));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(11_000));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('counts on no more than an hour for a lock that never ends', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    // The one of an item with a working copy, too long for a browser's timer.
    answer = { ...held, timeout: 71582788 * 60 };
    renderLock();
    await screen.findByLabelText('Title');
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(30 * 60_000));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('releases the lock when the page closes', async () => {
    renderLock();
    await screen.findByLabelText('Title');
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await act(async () => {});
    window.dispatchEvent(new Event('pagehide'));
    expect(requests()).toContain('DELETE /@lock/my-page');
  });

  it("does not lock an item that can't be locked", async () => {
    renderLock({ lockable: false });
    await screen.findByLabelText('Title');
    await focusWindow();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('says who is editing the item, and opens the editor after unlocking', async () => {
    let holder: LockHolder | null = jane;
    renderLock({ loadHolder: () => holder });
    expect(
      await screen.findByRole('heading', { name: /cmsui.lock.title/ }),
    ).toBeVisible();
    expect(screen.queryByLabelText('Title')).toBeNull();
    // Looking at the notice doesn't touch the lock.
    expect(fetchMock).not.toHaveBeenCalled();

    holder = null;
    fireEvent.click(
      screen.getByRole('button', { name: 'cmsui.lock.unlockAndEdit' }),
    );
    expect(await screen.findByLabelText('Title')).toBeVisible();
    expect(JSON.parse(fetchMock.mock.calls[0][1]!.body as string)).toEqual({
      force: true,
    });
  });

  it('has no unlock button when the backend does not allow it', async () => {
    renderLock({ loadHolder: () => ({ ...jane, stealable: false }) });
    await screen.findByRole('heading');
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/my-page');
  });

  it('says so when unlocking fails', async () => {
    answer = taken;
    renderLock({ loadHolder: () => jane });
    fireEvent.click(await screen.findByRole('button'));
    expect(await screen.findByText('cmsui.lock.unlockFailed')).toBeVisible();
  });

  it('says nothing when the session is over, and locks again after a login', async () => {
    renderLock();
    const input = await screen.findByLabelText('Title');
    fireEvent.change(input, { target: { value: 'My text' } });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    fetchMock.mockResolvedValueOnce(
      Response.json({ message: 'Not logged in' }, { status: 401 }),
    );
    await focusWindow();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    // The notice about the session is enough.
    expect(show).not.toHaveBeenCalled();
    expect(input).toHaveValue('My text');

    // Someone took the lock meanwhile.
    answer = taken;
    await focusWindow();
    await waitFor(() => expect(show).toHaveBeenCalledTimes(1));
    expect(show.mock.calls[0][0].title).toContain('cmsui.lock.lostTitle');
  });

  it('keeps the editor open when someone takes the lock', async () => {
    renderLock();
    const input = await screen.findByLabelText('Title');
    fireEvent.change(input, { target: { value: 'My text' } });

    answer = taken;
    await focusWindow();
    await waitFor(() => expect(show).toHaveBeenCalledTimes(1));
    expect(show.mock.calls[0][0].title).toContain('cmsui.lock.lostTitle');
    expect(input).toHaveValue('My text');

    // The same news isn't told twice, unless a save was refused.
    await focusWindow();
    expect(show).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Report' }));
    await waitFor(() => expect(show).toHaveBeenCalledTimes(2));

    // Unlocking from the notice.
    answer = held;
    await act(async () => show.mock.calls[1][0].action.onAction());
    await waitFor(() => expect(show).toHaveBeenCalledTimes(3));
    expect(show.mock.calls[2][0].title).toBe('cmsui.lock.regainedTitle');
    expect(input).toHaveValue('My text');
  });
});
