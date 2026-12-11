import { afterEach, describe, expect, it, vi } from 'vitest';
import { RouterContextProvider } from 'react-router';
import { ploneClientContext } from '@plone/react-router/context';
import { action, loader } from './transactions';

vi.mock('@plone/react-router', () => ({
  requireAuthCookie: vi.fn().mockResolvedValue('fake-token'),
}));

const send = vi.fn();
vi.mock('../../helpers/contentTypesBackend', () => ({
  restApiRequest: () => send,
}));

const URL_ = 'http://example.com/@transactions';
const context = () => {
  const value = new RouterContextProvider();
  value.set(ploneClientContext, {} as any);
  return value;
};
const args = (request: Request) =>
  ({
    request,
    params: {},
    context: context(),
    unstable_pattern: '/@transactions',
    unstable_url: new URL(request.url),
  }) as any;
const patch = (body: unknown) =>
  new Request(URL_, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

describe('@transactions resource route', () => {
  afterEach(() => {
    send.mockReset();
  });

  it('lists the transactions through the plone.restapi driver', async () => {
    send.mockResolvedValue([
      {
        id: 'QkJC 2026-12-01T11:00:00 /Plone/news/PATCH_application_json_',
        description: '/Plone/news/PATCH_application_json_',
        username: '/Plone/acl_users editor',
        time: '2026-12-01T11:00:00',
        size: 1024,
      },
    ]);
    const response = await loader(args(new Request(URL_)));
    expect(send).toHaveBeenCalledWith('get', '/@transactions', undefined);
    expect(response.data).toEqual([
      expect.objectContaining({
        path: '/Plone/news/PATCH_application_json_',
        user: 'editor',
      }),
    ]);
  });

  it('undoes the transactions it is given', async () => {
    send.mockResolvedValue({ message: 'ok' });
    const response = await action(args(patch({ ids: ['a', 'b'] })));
    expect(send).toHaveBeenCalledWith('patch', '/@transactions', {
      data: { transaction_ids: ['a', 'b'] },
    });
    expect(response.init?.status).toBe(200);
  });

  it('refuses an undo without transactions', async () => {
    const response = await action(args(patch({ ids: [] })));
    expect(send).not.toHaveBeenCalled();
    expect(response.init?.status).toBe(400);
  });

  it("answers with plone.restapi's message and status when it fails", async () => {
    send.mockRejectedValue({
      status: 400,
      data: { message: "{'errors': 'Failed in undoing transactions'}" },
    });
    const response = await action(args(patch({ ids: ['a'] })));
    expect(response.init?.status).toBe(400);
    expect(response.data).toEqual({
      message: 'Failed in undoing transactions',
    });
  });
});
