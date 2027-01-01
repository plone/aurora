import { RouterContextProvider, type ActionFunctionArgs } from 'react-router';
import { ploneClientContext } from '@plone/react-router/context';
import {
  getAuthFromRequest,
  getTokenExpiration,
  getTokenExpiresIn,
  renewAuthOnResponse,
} from '@plone/react-router';
import { isSameOrigin } from '../../helpers/sameOrigin';

const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });

/**
 * `POST /@login-renew`: renews the session of the logged in user. The new
 * token only travels in the HTTP-only cookie: the page gets the seconds until
 * it expires, and when that is, both `null` if it never does.
 *
 * A 401 means that the session is over. It leaves the cookie alone, since
 * another tab may have set a new one in the meantime.
 */
export async function action({
  request,
  context,
}: ActionFunctionArgs<RouterContextProvider>) {
  if (request.method !== 'POST') {
    return json({ message: 'Method not allowed' }, 405);
  }
  if (!isSameOrigin(request)) return json({ message: 'Forbidden' }, 403);
  if (!(await getAuthFromRequest(request))) {
    return json({ message: 'Not logged in' }, 401);
  }

  let token: string;
  try {
    ({
      data: { token },
    } = await context.get(ploneClientContext).loginRenew());
  } catch (error) {
    const status = Number((error as { status?: number })?.status) || 500;
    return json({ message: "The session couldn't be renewed" }, status);
  }

  const expires = getTokenExpiration(token);
  return renewAuthOnResponse(
    request,
    json({
      expiresIn: getTokenExpiresIn(token) ?? null,
      expiresAt: expires ? expires.getTime() / 1000 : null,
    }),
    token,
    { expires },
  );
}
