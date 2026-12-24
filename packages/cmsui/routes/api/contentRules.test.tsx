import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RouterContextProvider } from 'react-router';
import { ploneClientContext } from '@plone/react-router/context';
import { requireAuthCookie } from '@plone/react-router';
import { createRestApiContentRulesDriver } from '@plone/controlpanels';
import { action } from './contentRules';

vi.mock('@plone/react-router', () => ({
  requireAuthCookie: vi.fn().mockResolvedValue('token'),
}));

const driver = {
  getRule: vi.fn(),
  moveElement: vi.fn(),
};

vi.mock('@plone/controlpanels', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@plone/controlpanels')>()),
  createRestApiContentRulesDriver: vi.fn(() => driver),
}));

const call = async (
  body: unknown,
  method = 'POST',
  headers: Record<string, string> = {},
) => {
  const context = new RouterContextProvider();
  context.set(ploneClientContext, { config: {} } as never);
  const request = new Request('http://localhost/@content-rules', {
    method,
    headers: {
      'Content-Type': 'application/json',
      'Sec-Fetch-Site': 'same-origin',
      ...headers,
    },
    body: JSON.stringify(body),
  });
  const { data, init } = (await action({
    request,
    context,
    params: { '*': '' },
    pattern: '',
    url: new URL(request.url),
  })) as { data: unknown; init: ResponseInit };
  return { data, status: init.status };
};

describe('@content-rules', () => {
  beforeEach(() => vi.clearAllMocks());

  it('calls a method of the driver, for logged-in users', async () => {
    driver.getRule.mockResolvedValue({ id: 'rule-1' });

    expect(await call({ method: 'getRule', args: ['rule-1'] })).toEqual({
      data: { id: 'rule-1' },
      status: 200,
    });
    expect(driver.getRule).toHaveBeenCalledWith('rule-1');
    expect(requireAuthCookie).toHaveBeenCalled();
  });

  it('answers a method without a result', async () => {
    driver.moveElement.mockResolvedValue(undefined);

    expect(
      await call({
        method: 'moveElement',
        args: ['rule-1', 'action', 1, 'up'],
      }),
    ).toEqual({ data: null, status: 200 });
  });

  it.each([
    ['an unknown method', { method: 'constructor', args: [] }],
    ['a property of the driver', { method: 'capabilities', args: [] }],
    ['missing arguments', { method: 'getRule', args: [] }],
    ['too many arguments', { method: 'getRule', args: ['a', 'b'] }],
    [
      'an argument of another type',
      { method: 'moveElement', args: ['rule-1', 'action', '../1', 'up'] },
    ],
    ['no call at all', null],
  ])('refuses %s', async (_, body) => {
    expect((await call(body)).status).toBe(400);
    expect(createRestApiContentRulesDriver).not.toHaveBeenCalled();
  });

  it('refuses other HTTP methods', async () => {
    expect((await call({ method: 'listRules' }, 'DELETE')).status).toBe(405);
  });

  it.each([
    ['another site', { 'Sec-Fetch-Site': 'cross-site' }, 403],
    ['a form', { 'Content-Type': 'text/plain' }, 415],
  ])('refuses a call from %s', async (_, headers, status) => {
    const body = { method: 'getRule', args: ['rule-1'] };
    expect((await call(body, 'POST', headers)).status).toBe(status);
    expect(createRestApiContentRulesDriver).not.toHaveBeenCalled();
  });

  it('passes on what the backend says', async () => {
    driver.getRule.mockRejectedValue(
      Object.assign(new Error('Unauthorized'), { status: 401 }),
    );

    expect(await call({ method: 'getRule', args: ['rule-1'] })).toEqual({
      data: { message: 'Unauthorized' },
      status: 401,
    });
  });
});
