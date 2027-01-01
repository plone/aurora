import { RouterContextProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { getAuthFromRequest } from '@plone/react-router';
import { ploneClientContext } from '@plone/react-router/context';
import { action } from './lock';

// A token of the user `jane`.
const token = `x.${btoa(JSON.stringify({ sub: 'jane' }))}.x`;
vi.mock('@plone/react-router', () => ({
  getAuthFromRequest: vi.fn(async () => token),
}));

const lockOf = (creator: string) => ({
  data: {
    locked: true,
    stealable: true,
    creator,
    creator_name: creator.toUpperCase(),
    created: '2026-12-30T10:00:00+00:00',
    timeout: 600,
    token: 'secret-token',
  },
});

async function call(
  client: Record<string, unknown>,
  { method = 'POST', body = {}, site = 'same-origin' } = {},
) {
  const cli = {
    createLock: vi.fn().mockResolvedValue(lockOf('jane')),
    updateLock: vi.fn().mockResolvedValue(lockOf('jane')),
    deleteLock: vi.fn().mockResolvedValue({ data: { locked: false } }),
    ...client,
  };
  const context = new RouterContextProvider();
  context.set(ploneClientContext, cli as any);
  const request = new Request('http://localhost/@lock/my-page', {
    method,
    headers: { 'Sec-Fetch-Site': site },
    body: JSON.stringify(body),
  });
  const response = await action({
    request,
    context,
    params: { '*': 'my-page' },
    pattern: '/@lock/*',
    url: new URL(request.url),
  });
  return { status: response.status, body: await response.json(), cli };
}

describe('@lock', () => {
  it('locks the item and renews the lock', async () => {
    const { body, cli } = await call({});
    expect(body).toEqual({ held: true, holder: null, timeout: 600 });
    expect(cli.updateLock).toHaveBeenCalledWith({ path: '/my-page' });
    expect(cli.deleteLock).not.toHaveBeenCalled();
  });

  it('tells who else has the lock, without its token', async () => {
    const { body, cli } = await call({
      createLock: vi.fn().mockResolvedValue(lockOf('john')),
    });
    expect(body).toEqual({
      held: false,
      holder: {
        name: 'JOHN',
        date: '2026-12-30T10:00:00+00:00',
        stealable: true,
      },
    });
    expect(cli.updateLock).not.toHaveBeenCalled();
  });

  it('takes the lock from another user', async () => {
    const { body, cli } = await call({}, { body: { force: true } });
    expect(cli.deleteLock).toHaveBeenCalledWith({
      path: '/my-page',
      data: { force: true },
    });
    expect(body.held).toBe(true);
  });

  it('holds nothing when the site has locking turned off', async () => {
    const { body } = await call({
      createLock: vi.fn().mockResolvedValue({ data: { locked: false } }),
    });
    expect(body).toEqual({ held: false, holder: null });
  });

  it('releases only the own lock', async () => {
    const { cli } = await call({}, { method: 'DELETE' });
    expect(cli.deleteLock).toHaveBeenCalledWith({ path: '/my-page', data: {} });
  });

  it('refuses requests of other sites', async () => {
    const { status, cli } = await call({}, { site: 'cross-site' });
    expect(status).toBe(403);
    expect(cli.createLock).not.toHaveBeenCalled();
  });

  it.each(['POST', 'DELETE'])(
    'answers a %s without a session, instead of sending it to the login page',
    async (method) => {
      vi.mocked(getAuthFromRequest).mockResolvedValueOnce(undefined);
      const { status, cli } = await call({}, { method });
      expect(status).toBe(401);
      expect(cli.createLock).not.toHaveBeenCalled();
      expect(cli.deleteLock).not.toHaveBeenCalled();
    },
  );

  it("passes on the backend's status", async () => {
    const { status } = await call({
      createLock: vi.fn().mockRejectedValue({ status: 401 }),
    });
    expect(status).toBe(401);
  });
});
