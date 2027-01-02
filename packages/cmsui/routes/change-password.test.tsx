import { describe, expect, it, vi } from 'vitest';
import { RouterContextProvider } from 'react-router';
import { setAuthOnResponse } from '@plone/react-router';
import {
  ploneAuthRefusedContext,
  ploneClientContext,
  ploneUserContext,
} from '@plone/react-router/context';
import { action, loader } from './change-password';

const sessionCookies = async () =>
  (await setAuthOnResponse(new Response(), 'a.jwt.token')).headers
    .getSetCookie()
    .map((header) => header.split(';')[0])
    .join('; ');

const jane = {
  id: 'jane@example.com',
  username: 'jane',
  groups: { items: [] },
};
const passwords = {
  old_password: 'the old one',
  new_password: 'the new one',
  confirm_password: 'the new one',
};

async function setup({
  fields = passwords as Record<string, string>,
  user = jane as object | null,
  session = true,
  refused = false,
  site = 'same-origin',
  updatePassword = vi.fn().mockResolvedValue({ data: undefined }),
} = {}) {
  const context = new RouterContextProvider();
  context.set(ploneClientContext, { updatePassword } as any);
  context.set(ploneUserContext, user as any);
  context.set(ploneAuthRefusedContext, refused);
  const headers = {
    'Sec-Fetch-Site': site,
    ...(session && { Cookie: await sessionCookies() }),
  };
  const url = 'http://example.com/@@change-password';
  const args = (request: Request) => ({
    request,
    params: {},
    context,
    pattern: '/@@change-password',
    url: new URL(url),
  });
  return {
    updatePassword,
    load: () => loader(args(new Request(url, { headers }))),
    submit: () =>
      action(
        args(
          new Request(url, {
            method: 'POST',
            headers,
            body: new URLSearchParams(fields),
          }),
        ),
      ),
  };
}

const refuse = (status: number, data?: object) =>
  vi.fn().mockRejectedValue({ status, data });

describe('The change password route', () => {
  it('sends a visitor to the login page, and back', async () => {
    for (const options of [{ session: false }, { refused: true }]) {
      const { load } = await setup(options);
      const response = await load().catch((thrown) => thrown);
      expect(response.status).toBe(302);
      expect(response.headers.get('Location')).toBe(
        '/login?return_url=%2F%40%40change-password',
      );
    }
  });

  it('tells whether the site has the account', async () => {
    expect(await (await setup()).load()).toEqual({
      username: 'jane',
      canChange: true,
    });
    const admin = { id: 'admin', username: 'admin' };
    expect(await (await setup({ user: admin })).load()).toEqual({
      username: 'admin',
      canChange: false,
    });
  });

  it('changes the password of the logged-in user only', async () => {
    const { submit, updatePassword } = await setup({
      fields: { ...passwords, id: 'admin', username: 'admin' },
    });
    const result = await submit();
    expect(result.data).toEqual({ ok: true });
    expect(updatePassword).toHaveBeenCalledExactlyOnceWith({
      id: 'jane%40example.com',
      data: { old_password: 'the old one', new_password: 'the new one' },
    });
  });

  it.each([
    ['another site', { site: 'cross-site' }],
    ['another subdomain', { site: 'same-site' }],
  ])('refuses a form of %s', async (_, options) => {
    const { submit, updatePassword } = await setup(options);
    await expect(submit()).rejects.toMatchObject({ init: { status: 403 } });
    expect(updatePassword).not.toHaveBeenCalled();
  });

  it.each([
    [{ session: false }, { code: 'sessionEnded' }],
    [{ refused: true }, { code: 'sessionEnded' }],
    [{ user: null }, { code: 'failed' }],
    [{ user: { id: 'admin' } }, { code: 'otherAccount' }],
    [
      { fields: { ...passwords, old_password: '' } },
      { errors: { old_password: { code: 'currentRequired' } } },
    ],
    [
      {
        fields: {
          ...passwords,
          new_password: 'short',
          confirm_password: 'short',
        },
      },
      {
        errors: {
          new_password: { code: 'passwordTooShort', params: { min: 8 } },
        },
      },
    ],
    [
      { fields: { ...passwords, confirm_password: 'another one' } },
      { errors: { confirm_password: { code: 'passwordsDoNotMatch' } } },
    ],
  ])('asks Plone for nothing with %j', async (options, failure) => {
    const { submit, updatePassword } = await setup(options);
    expect((await submit()).data).toEqual({ ok: false, ...failure });
    expect(updatePassword).not.toHaveBeenCalled();
  });

  it.each([
    [
      'a wrong password',
      refuse(403, { error: { type: 'Wrong password', message: 'wrong' } }),
      { errors: { old_password: { code: 'wrongPassword' } } },
    ],
    [
      'a missing permission',
      refuse(403, { error: { type: 'Not allowed', message: 'no' } }),
      { code: 'notAllowed' },
    ],
    [
      'the password policy',
      refuse(400, { type: 'BadRequest', message: 'Add a number.' }),
      {
        errors: {
          new_password: {
            code: 'passwordRejected',
            params: { message: 'Add a number.' },
          },
        },
      },
    ],
    ['a session that ends', refuse(401), { code: 'sessionEnded' }],
    ['an error', refuse(500, { message: 'Oops' }), { code: 'failed' }],
  ])('tells about %s', async (_, updatePassword, failure) => {
    const { submit } = await setup({ updatePassword });
    const result = await submit();
    expect(result.data).toEqual({ ok: false, ...failure });
    expect(JSON.stringify(result)).not.toMatch(/the (old|new) one/);
  });
});
