// What a browser ends up with when the responses of several requests arrive in
// another order than the requests were sent in.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RouterContextProvider, type LoaderFunctionArgs } from 'react-router';
import config from '@plone/registry';
import { cookie, getAuthFromRequest } from '@plone/react-router';
import { ploneClientContext } from '@plone/react-router/context';
import { action as renewAction } from '../api/login-renew';
import { action as loginAction } from './login';
import { loader as logoutLoader } from './logout';

/** The cookies of a browser, which every response changes as it arrives. */
class Browser {
  cookies = new Map<string, string>();

  request(path: string, init: RequestInit = {}) {
    return new Request(`http://example.com${path}`, {
      ...init,
      headers: {
        ...init.headers,
        'Sec-Fetch-Site': 'same-origin',
        Cookie: [...this.cookies].map((pair) => pair.join('=')).join('; '),
      },
    });
  }

  receive(response: Response) {
    for (const header of response.headers.getSetCookie()) {
      const [pair, ...attributes] = header.split('; ');
      const [name, value] = pair.split(/=(.*)/s);
      if (attributes.includes('Max-Age=0')) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  token() {
    return getAuthFromRequest(this.request('/'));
  }
}

const args = (request: Request, client: object = {}) => {
  const context = new RouterContextProvider();
  context.set(ploneClientContext, client as any);
  return {
    request,
    params: {},
    context,
    url: new URL(request.url),
  } as unknown as LoaderFunctionArgs<RouterContextProvider>;
};

const logIn = async (browser: Browser, token: string) =>
  (await loginAction(
    args(
      browser.request('/login', {
        method: 'POST',
        body: new URLSearchParams({ username: 'admin', password: 'secret' }),
      }),
      { login: vi.fn().mockResolvedValue({ data: { token } }) },
    ),
  )) as Response;

const renew = (browser: Browser, token: string) =>
  renewAction(
    args(browser.request('/@login-renew', { method: 'POST' }), {
      loginRenew: vi.fn().mockResolvedValue({ data: { token } }),
    }),
  );

describe('the session, when responses arrive late', () => {
  afterEach(() => {
    config.settings = {};
  });

  const loggedIn = async () => {
    const browser = new Browser();
    browser.receive(await logIn(browser, 'first'));
    return browser;
  };

  /** A cookie from before the sessions had an id, or from an add-on. */
  const loggedInWithPlainCookie = async () => {
    const browser = new Browser();
    const response = new Response();
    response.headers.append('Set-Cookie', await cookie.serialize('first'));
    browser.receive(response);
    return browser;
  };

  describe.each([
    ['a login', loggedIn],
    ['a cookie with only the token', loggedInWithPlainCookie],
  ])('after %s', (_, start) => {
    it('renews', async () => {
      const browser = await start();
      expect(await browser.token()).toBe('first');
      browser.receive(await renew(browser, 'second'));
      expect(await browser.token()).toBe('second');
      browser.receive(await renew(browser, 'third'));
      expect(await browser.token()).toBe('third');
    });

    it('stays logged out when a renewal arrives after the logout', async () => {
      const browser = await start();
      const late = await renew(browser, 'second');
      browser.receive(await logoutLoader());
      browser.receive(late);
      expect(await browser.token()).toBeUndefined();
      // And the user can log in again.
      browser.receive(await logIn(browser, 'third'));
      expect(await browser.token()).toBe('third');
    });
  });

  it('never goes back to an earlier user', async () => {
    const browser = await loggedIn();
    const late = await renew(browser, 'second');
    browser.receive(await logoutLoader());
    browser.receive(await logIn(browser, 'other user'));
    browser.receive(late);
    expect(await browser.token()).not.toBe('second');
  });
});
