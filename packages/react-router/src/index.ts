import { jwtDecode } from 'jwt-decode';
import { createCookie, redirect, type LoaderFunctionArgs } from 'react-router';

const secret = process.env.COOKIE_SECRET || 'default';
if (secret === 'default' && process.env.NODE_ENV === 'production') {
  console.warn(
    '🚨 No COOKIE_SECRET environment variable set, using default. The app is insecure in production.',
  );
}

export const cookie = createCookie('auth_seven', {
  secrets: [secret],
  // 30 days
  // maxAge: 30 * 24 * 60 * 60,
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
});

/** Language preference shared by i18n detection and the preferences form. */
export const localeCookie = createCookie('aurora_language', {
  path: '/',
  sameSite: 'lax',
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  maxAge: 60 * 60 * 24 * 365,
});

export async function getAuthFromRequest(
  request: Request,
): Promise<string | undefined> {
  let token;
  try {
    token = await cookie.parse(request.headers.get('Cookie'));
  } catch {
    // asd
  }
  return token ?? undefined;
}

/**
 * When a token stops being valid. `undefined` for a token that never expires,
 * as Plone issues them with a token timeout of 0, or that can't be read.
 */
export function getTokenExpiration(token: string): Date | undefined {
  try {
    const { exp } = jwtDecode(token);
    return typeof exp === 'number' ? new Date(exp * 1000) : undefined;
  } catch {
    return undefined;
  }
}

/** The seconds until a token expires, 0 if it has expired already. */
export function getTokenExpiresIn(token: string): number | undefined {
  const expiration = getTokenExpiration(token);
  return (
    expiration &&
    Math.max(0, Math.floor((expiration.getTime() - Date.now()) / 1000))
  );
}

/**
 * Whether a request comes with a token that has not expired. The backend can
 * still refuse it.
 */
export async function hasOpenSession(request: Request): Promise<boolean> {
  const token = await getAuthFromRequest(request);
  return !!token && getTokenExpiresIn(token) !== 0;
}

export async function setAuthOnResponse(
  response: Response,
  token: string,
  options?: Parameters<typeof cookie.serialize>[1],
) {
  const header = await cookie.serialize(token, options);
  response.headers.append('Set-Cookie', header);
  return response;
}

export async function clearAuthOnResponse(
  response: Response,
  options?: Parameters<typeof cookie.serialize>[1],
) {
  const header = await getClearAuthCookieHeader(options);
  response.headers.append('Set-Cookie', header);
  return response;
}

export async function getClearAuthCookieHeader(
  options?: Parameters<typeof cookie.serialize>[1],
) {
  return await cookie.serialize('', {
    maxAge: 0,
    ...options,
  });
}

export async function requireAuthCookie(request: Request) {
  const token = await getAuthFromRequest(request);
  if (!token) {
    throw await redirectWithClearedCookie('/login');
  }
  return token;
}

/**
 * Where a login sends the visitor afterwards: the request's `return_url`
 * query parameter when it names a path on this site, otherwise `fallback`,
 * the site root. A value with control characters is refused outright (a
 * browser strips tabs and line breaks, so `/\t/host` reads as `//host`), and
 * the rest is resolved with the URL parser, the way a browser reads a
 * `Location` header, so `//host` and `/\host` cannot point at another host. This
 * is the receiving half of the convention the header's login link
 * (`AnonymousTools`) sends; Plone Classic's `came_from` and Volto's
 * `return_url` behave the same way, and neither leaves the site.
 */
export function getReturnUrl(request: Request, fallback = '/'): string {
  const { origin, searchParams } = new URL(request.url);
  const returnUrl = searchParams.get('return_url');
  // eslint-disable-next-line no-control-regex
  if (!returnUrl?.startsWith('/') || /[\x00-\x1f\x7f]/.test(returnUrl)) {
    return fallback;
  }
  const target = new URL(returnUrl, origin);
  if (target.origin !== origin) {
    return fallback;
  }
  return `${target.pathname}${target.search}${target.hash}`;
}

export async function redirectIfLoggedInLoader({
  request,
}: LoaderFunctionArgs) {
  const token = await getAuthFromRequest(request);
  if (token) {
    throw redirect(getReturnUrl(request));
  }
  return null;
}

export async function redirectWithClearedCookie(url = '/') {
  return clearAuthOnResponse(redirect(url));
}

export { getPloneClientClass } from './client';
