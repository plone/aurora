import type { Page } from '@playwright/test';
import { setAuthOnResponse } from '@plone/react-router';

export type LoginOptions = {
  apiURL?: string;
  frontendURL?: string;
  username?: string;
  password?: string;
  api?: 'plone' | 'guillotina';
};

function getDefaults(options: LoginOptions) {
  const hostname = process.env.BACKEND_HOST || '127.0.0.1';
  const siteId = process.env.SITE_ID || 'plone';

  const api =
    options.api || (process.env.API === 'guillotina' ? 'guillotina' : 'plone');

  const apiURL =
    options.apiURL ||
    (api === 'guillotina'
      ? `http://${hostname}:8081/db/web`
      : process.env.API_PATH || `http://${hostname}:55001/${siteId}`);

  const username =
    options.username || (api === 'guillotina' ? 'admin' : 'admin');
  const password =
    options.password || (api === 'guillotina' ? 'admin' : 'secret');

  const frontendURL =
    options.frontendURL || process.env.FRONTEND_URL || 'http://localhost:3000';

  return { apiURL, username, password, frontendURL };
}

function normalizeSameSite(value: string): 'Lax' | 'Strict' | 'None' {
  switch (value.toLowerCase()) {
    case 'none':
      return 'None';
    case 'strict':
      return 'Strict';
    default:
      return 'Lax';
  }
}

/** Sets the cookies of a session with a token, the way the server does. */
export async function openSession(
  page: Page,
  token: string,
  url = process.env.FRONTEND_URL || 'http://localhost:3000',
) {
  const { headers } = await setAuthOnResponse(new Response(), token);
  await page.context().addCookies(
    headers.getSetCookie().map((header) => {
      const [, name, value] = header.match(/^([^=]+)=([^;]*)/)!;
      return {
        name,
        value,
        url,
        httpOnly: /; ?HttpOnly/i.test(header),
        secure: /; ?Secure/i.test(header),
        sameSite: normalizeSameSite(
          /; ?SameSite=([^;]+)/i.exec(header)?.[1] || 'lax',
        ),
      };
    }),
  );
}

/**
 * Logs in by POSTing to `${apiURL}/@login` and setting the signed session
 * cookies in the current browser context (same behavior as the Cypress helper).
 *
 * Usage:
 *   await login(page);
 *   await page.goto('/');
 *
 * Note: the cookies are signed with `process.env.COOKIE_SECRET`. It must match
 * the app's secret for the cookies to be accepted server-side.
 */
export async function login(page: Page, options: LoginOptions = {}) {
  const { apiURL, username, password, frontendURL } = getDefaults(options);

  const response = await page.request.post(`${apiURL}/@login`, {
    headers: { Accept: 'application/json' },
    data: { login: username, password },
  });

  if (!response.ok()) {
    throw new Error(
      `Login failed: POST ${apiURL}/@login returned ${response.status()} ${response.statusText()}`,
    );
  }

  const body = (await response.json()) as { token?: string };
  if (!body.token) {
    throw new Error('Login failed: response did not include body.token');
  }

  await openSession(page, body.token, frontendURL);

  return { token: body.token };
}
