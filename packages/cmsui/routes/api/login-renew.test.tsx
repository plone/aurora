import { describe, expect, it, vi } from 'vitest';
import { RouterContextProvider } from 'react-router';
import { cookie, setAuthOnResponse } from '@plone/react-router';
import { ploneClientContext } from '@plone/react-router/context';
import { action } from './login-renew';

const jwt = (payload: object) =>
  `e30.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.x`;

const inAnHour = () => Math.floor(Date.now() / 1000) + 3600;

/** The `Cookie` header of a session with a token. */
const sessionCookies = async (token: string) =>
  (await setAuthOnResponse(new Response(), token)).headers
    .getSetCookie()
    .map((header) => header.split(';')[0])
    .join('; ');

async function renew(
  loginRenew = vi.fn(),
  {
    method = 'POST',
    site = 'same-origin',
    token = 'old' as string | null,
  } = {},
) {
  const context = new RouterContextProvider();
  context.set(ploneClientContext, { loginRenew } as any);
  const request = new Request('http://example.com/@login-renew', {
    method,
    headers: {
      'Sec-Fetch-Site': site,
      ...(token && { Cookie: await sessionCookies(token) }),
    },
  });
  return action({
    request,
    params: {},
    context,
    pattern: '/@login-renew',
    url: new URL(request.url),
  });
}

describe('@login-renew', () => {
  it('sets the new token in the cookie, and only tells how long it lasts', async () => {
    const exp = inAnHour();
    const token = jwt({ sub: 'admin', exp });
    const response = await renew(
      vi.fn().mockResolvedValue({ data: { token } }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    const body = await response.text();
    expect(body).not.toContain(token);
    expect(JSON.parse(body).expiresIn).toBeGreaterThan(3590);
    expect(JSON.parse(body).expiresAt).toBe(exp);

    const header = response.headers.get('Set-Cookie')!;
    expect(await cookie.parse(header)).toMatchObject({ token });
    expect(header).toContain('HttpOnly');
    expect(header).toContain('SameSite=Lax');
    expect(header).toContain('Path=/');
    expect(header).toContain('Expires=');
  });

  it('answers null for a token that never expires', async () => {
    const response = await renew(
      vi.fn().mockResolvedValue({ data: { token: jwt({ sub: 'admin' }) } }),
    );
    expect(await response.json()).toEqual({ expiresIn: null, expiresAt: null });
    expect(response.headers.get('Set-Cookie')).not.toContain('Expires=');
  });

  it('leaves the cookie alone when the backend refuses the token', async () => {
    const response = await renew(vi.fn().mockRejectedValue({ status: 401 }));
    expect(response.status).toBe(401);
    expect(response.headers.get('Set-Cookie')).toBeNull();
  });

  it('answers a 500 when the backend is not reachable', async () => {
    const response = await renew(vi.fn().mockRejectedValue(new TypeError()));
    expect(response.status).toBe(500);
  });

  it.each([
    [401, { token: null }],
    [403, { site: 'cross-site' }],
    [405, { method: 'PUT' }],
  ])('answers a %i without calling the backend', async (status, options) => {
    const loginRenew = vi.fn();
    expect((await renew(loginRenew, options)).status).toBe(status);
    expect(loginRenew).not.toHaveBeenCalled();
  });
});
