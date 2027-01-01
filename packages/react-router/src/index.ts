import { jwtDecode } from 'jwt-decode';
import {
  createCookie,
  redirect,
  type CookieOptions,
  type LoaderFunctionArgs,
} from 'react-router';

const secret = process.env.COOKIE_SECRET || 'default';
if (secret === 'default' && process.env.NODE_ENV === 'production') {
  console.warn(
    '🚨 No COOKIE_SECRET environment variable set, using default. The app is insecure in production.',
  );
}

const authCookieOptions: CookieOptions = {
  secrets: [secret],
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
};

/**
 * The cookie with the user's token. Read it with `getAuthFromRequest`, which
 * knows whether the token still counts.
 *
 * A browser applies the responses in the order they arrive, so the one to an
 * older request can overwrite this cookie after a logout, or after a renewal.
 * Two more cookies settle what counts:
 *
 * - `auth_seven_session` has the id of the session that is open. Only a login
 *   and a logout set it. A renewal keeps the id, so the token that it brings
 *   after the logout doesn't count.
 * - `auth_seven_refused` tells which token the backend refused, so a newer one
 *   isn't lost with it.
 */
export const cookie = createCookie('auth_seven', authCookieOptions);

const sessionCookie = createCookie('auth_seven_session', {
  ...authCookieOptions,
  // The token decides when a session ends. This one has to last longer, and
  // browsers keep no cookie for more than 400 days.
  maxAge: 400 * 24 * 60 * 60,
});

const refusedCookie = createCookie('auth_seven_refused', authCookieOptions);

/** The id in `sessionCookie` after a logout: no token has it. */
const NO_SESSION = 'none';

type AuthCookie = { token: string; session?: string };
type SerializeOptions = Parameters<typeof cookie.serialize>[1];

/** Language preference shared by i18n detection and the preferences form. */
export const localeCookie = createCookie('aurora_language', {
  path: '/',
  sameSite: 'lax',
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  maxAge: 60 * 60 * 24 * 365,
});

const hash = async (token: string) => {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(token),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
};

const parseCookie = async (
  { parse }: Pick<typeof cookie, 'parse'>,
  request: Request,
) => {
  try {
    return (await parse(request.headers.get('Cookie'))) || undefined;
  } catch {
    return undefined;
  }
};

/**
 * The token and the session's id of a request. A cookie with only the token,
 * set before the sessions had an id, counts until the next logout.
 */
async function getSession(request: Request): Promise<AuthCookie | undefined> {
  const value = await parseCookie(cookie, request);
  const auth: AuthCookie | undefined =
    typeof value === 'string' ? { token: value } : value;
  if (!auth?.token) return undefined;

  if (auth.session !== (await parseCookie(sessionCookie, request))) {
    return undefined;
  }
  const refused = await parseCookie(refusedCookie, request);
  if (refused && refused === (await hash(auth.token))) return undefined;
  return auth;
}

/**
 * The token of the logged in user. `undefined` after a logout, and when the
 * backend refused the token.
 */
export async function getAuthFromRequest(
  request: Request,
): Promise<string | undefined> {
  return (await getSession(request))?.token;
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

async function appendSession(
  response: Response,
  session: string,
  // The expiration is the token's.
  { expires, maxAge, ...options }: NonNullable<SerializeOptions> = {},
) {
  response.headers.append(
    'Set-Cookie',
    await sessionCookie.serialize(session, options),
  );
  return response;
}

/** Logs a user in: starts a session with the token of a login. */
export async function setAuthOnResponse(
  response: Response,
  token: string,
  options?: SerializeOptions,
) {
  const session = crypto.randomUUID();
  response.headers.append(
    'Set-Cookie',
    await cookie.serialize({ token, session } satisfies AuthCookie, options),
  );
  return appendSession(response, session, options);
}

/**
 * Gives the session of a request a new token. If the user logs out before the
 * response arrives, they stay logged out.
 */
export async function renewAuthOnResponse(
  request: Request,
  response: Response,
  token: string,
  options?: SerializeOptions,
) {
  const session = (await getSession(request))?.session;
  response.headers.append(
    'Set-Cookie',
    await cookie.serialize(session ? { token, session } : token, options),
  );
  return response;
}

/** Logs the user out, also if a renewal is still on its way. */
export async function clearAuthOnResponse(
  response: Response,
  options?: SerializeOptions,
) {
  response.headers.append(
    'Set-Cookie',
    await getClearAuthCookieHeader(options),
  );
  return appendSession(response, NO_SESSION, options);
}

/**
 * The `Set-Cookie` header that drops a token that the backend refused. Unlike
 * a logout, it leaves a newer token alone, which another tab may have got
 * since.
 */
export async function getRefusedAuthCookieHeader(token: string) {
  return refusedCookie.serialize(await hash(token));
}

/** Drops a token that the backend refused, and leaves a newer one alone. */
export async function refuseAuthOnResponse(response: Response, token: string) {
  response.headers.append(
    'Set-Cookie',
    await getRefusedAuthCookieHeader(token),
  );
  return response;
}

export async function getClearAuthCookieHeader(options?: SerializeOptions) {
  return await cookie.serialize('', {
    maxAge: 0,
    ...options,
  });
}

export async function requireAuthCookie(request: Request) {
  const token = await getAuthFromRequest(request);
  if (!token) {
    // The cookies stay: another tab may have logged in since.
    throw redirect('/login');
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
