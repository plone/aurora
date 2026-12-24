import { afterEach, describe, expect, it, vi } from 'vitest';
import { RouterContextProvider } from 'react-router';
import { apiRequest } from '@plone/client';
import {
  ploneClientContext,
  ploneContentContext,
  ploneSiteContext,
} from '@plone/react-router/context';
import { action, loader } from './register';

vi.mock('@plone/client', () => ({ apiRequest: vi.fn() }));

vi.mock('@plone/react-router', () => ({
  redirectIfLoggedInLoader: vi.fn().mockResolvedValue(null),
}));

const missing = (...fields: string[]) => ({
  status: 400,
  data: {
    error: {
      type: 'WrongParameterError',
      message: 'Error in fields.',
      errors: fields.map((field) => ({ field, message: 'Required' })),
    },
  },
});

function buildArgs(request: Request, cli: Record<string, unknown> = {}) {
  const context = new RouterContextProvider();
  context.set(ploneClientContext, { config: {}, ...cli } as any);
  context.set(ploneContentContext, { '@id': '/' } as any);
  context.set(ploneSiteContext, { 'plone.site_title': 'My site' } as any);
  return {
    request,
    params: {},
    context,
    pattern: '/register',
    url: new URL(request.url),
  };
}

function submit(fields: Record<string, string>, createUser = vi.fn()) {
  const request = new Request('http://example.com/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields),
  });
  return action(buildArgs(request, { createUser }));
}

afterEach(() => vi.clearAllMocks());

describe('register loader', () => {
  const load = async () =>
    (await loader(buildArgs(new Request('http://example.com/register'))))
      .registration;

  it.each([
    [['email', 'username'], { open: true, username: true, password: false }],
    [['email'], { open: true, username: false, password: false }],
    [
      ['email', 'username', 'password'],
      { open: true, username: true, password: true },
    ],
  ])('asks for what Plone requires: %j', async (fields, expected) => {
    vi.mocked(apiRequest).mockRejectedValue(missing(...fields));
    expect(await load()).toEqual(expected);
    // Never a complete user: an empty one can't be created.
    expect(apiRequest).toHaveBeenCalledWith(
      'post',
      '/@users',
      expect.objectContaining({ data: {} }),
    );
  });

  it.each([401, 403])('is closed when Plone answers %i', async (status) => {
    vi.mocked(apiRequest).mockRejectedValue({ status });
    expect((await load()).open).toBe(false);
  });

  it('fails when Plone does not answer', async () => {
    vi.mocked(apiRequest).mockRejectedValue({ status: 'ECONNREFUSED' });
    await expect(load()).rejects.toHaveProperty('status', 502);
  });
});

describe('register action', () => {
  const person = { fullname: ' Jane Doe ', email: ' jane@example.org ' };

  it('creates a user with a username, and asks for the password email', async () => {
    const createUser = vi.fn().mockResolvedValue({});
    expect(await submit({ ...person, username: 'jane' }, createUser)).toEqual({
      ok: true,
      password: false,
    });
    expect(createUser).toHaveBeenCalledWith({
      data: {
        fullname: 'Jane Doe',
        email: 'jane@example.org',
        username: 'jane',
        sendPasswordReset: true,
      },
    });
  });

  it('sends no username when the email is the login name', async () => {
    const createUser = vi.fn().mockResolvedValue({});
    await submit(person, createUser);
    expect(createUser.mock.calls[0][0].data).not.toHaveProperty('username');
  });

  it('sends the chosen password instead of asking for the email', async () => {
    const createUser = vi.fn().mockResolvedValue({});
    const result = await submit(
      { ...person, password: 'longenough', confirm_password: 'longenough' },
      createUser,
    );
    expect(result).toEqual({ ok: true, password: true });
    expect(createUser).toHaveBeenCalledWith({
      data: {
        fullname: 'Jane Doe',
        email: 'jane@example.org',
        password: 'longenough',
      },
    });
  });

  it('passes on only the fields of the form', async () => {
    const createUser = vi.fn().mockResolvedValue({});
    await submit({ ...person, roles: 'Manager' }, createUser);
    expect(createUser.mock.calls[0][0].data).not.toHaveProperty('roles');
  });

  it.each([
    [{ email: 'nope' }, 'invalidEmail'],
    [{ username: '' }, 'identifierRequired'],
    [{ username: 'jane doe' }, 'usernameNoSpaces'],
    [{ password: 'short', confirm_password: 'short' }, 'passwordTooShort'],
    [
      { password: 'longenough', confirm_password: 'different1' },
      'passwordsDoNotMatch',
    ],
  ])('validates on the server: %j', async (fields, code) => {
    const createUser = vi.fn();
    expect(await submit({ ...person, ...fields }, createUser)).toMatchObject({
      ok: false,
      code,
    });
    expect(createUser).not.toHaveBeenCalled();
  });

  it("shows Plone's explanation of a refused user", async () => {
    const message = 'The login name you selected is already in use.';
    const createUser = vi
      .fn()
      .mockRejectedValue({ status: 400, data: { error: { message } } });
    expect(await submit(person, createUser)).toEqual({
      ok: false,
      code: 'rejected',
      message,
    });
  });

  it.each([
    [403, 'closed'],
    [500, 'serverError'],
    ['ECONNREFUSED', 'serverError'],
  ])('maps a %s to %s', async (status, code) => {
    const createUser = vi.fn().mockRejectedValue({ status });
    expect(await submit(person, createUser)).toEqual({ ok: false, code });
  });
});
