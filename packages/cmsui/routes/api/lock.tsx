import { RouterContextProvider, type ActionFunctionArgs } from 'react-router';
import { getAuthFromRequest } from '@plone/react-router';
import { ploneClientContext } from '@plone/react-router/context';
import { getLockHolder, type LockHolder } from '@plone/layout/helpers';
import { isSameOrigin } from '../../helpers/sameOrigin';
import { getTokenUserId } from '../../helpers/tokenUserId.server';

export interface LockResult {
  /** Whether the user has the lock. */
  held: boolean;
  /** Who else has it. */
  holder: LockHolder | null;
  /** The seconds that the user's lock lasts, unless it's renewed. */
  timeout?: number;
}

const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });

/**
 * The lock of a content item, for the editor:
 *
 * - `POST /@lock/<path>` locks the item, or renews the user's own lock. With
 *   `{ "force": true }` it takes the lock from another user first.
 * - `DELETE /@lock/<path>` releases the user's own lock.
 *
 * A 401 means that the session is over. The editor stays open, and locks the item
 * again after the user has logged in.
 *
 * Neither is held nor has a holder an item that can't be locked, or a site
 * with locking turned off.
 */
export async function action({
  params,
  request,
  context,
}: ActionFunctionArgs<RouterContextProvider>) {
  if (request.method !== 'POST' && request.method !== 'DELETE') {
    return json({ message: 'Method not allowed' }, 405);
  }
  if (!isSameOrigin(request)) return json({ message: 'Forbidden' }, 403);

  const token = await getAuthFromRequest(request);
  if (!token) return json({ message: 'Not logged in' }, 401);
  const userId = getTokenUserId(token);
  const cli = context.get(ploneClientContext);
  const path = `/${params['*'] || ''}`;

  try {
    if (request.method === 'DELETE') {
      await cli.deleteLock({ path, data: {} });
      return json({ held: false, holder: null } satisfies LockResult);
    }

    const { force } = await request.json().catch(() => ({}));
    if (force === true) await cli.deleteLock({ path, data: { force } });

    const { data: lock } = await cli.createLock({ path, data: {} });
    const holder = getLockHolder(lock, userId);
    if (!lock.locked || holder) {
      return json({ held: false, holder } satisfies LockResult);
    }
    // The backend returns a lock that exists as it is, without renewing it.
    const { data: renewed } = await cli.updateLock({ path });
    return json({
      held: true,
      holder: null,
      timeout: renewed.timeout,
    } satisfies LockResult);
  } catch (error) {
    const status = Number((error as { status?: number })?.status) || 500;
    return json({ message: "The item couldn't be locked" }, status);
  }
}
