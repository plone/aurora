import { statusOf } from '../shared/restapi/request';
import type { UsersGroupsDriver } from './driver';
import { isManager, viewerFrom } from './permissions';
import type { UsersGroupsSettings, Viewer } from './types';

/** Every user: only without "many users". */
const ALL_USERS = 10_000;

/**
 * The viewer as they are now: what they change here may change them. Plone's
 * own `admin` is outside the site, so it isn't found, and has no groups. It's
 * the only one who could take the last Manager of the site away (any other
 * viewer can't lock themselves out), so for it this also finds the Managers,
 * unless the site has too many users to list.
 */
export async function loadViewer(
  driver: UsersGroupsDriver,
  viewer: Viewer,
  { manyUsers }: Pick<UsersGroupsSettings, 'manyUsers'>,
): Promise<Viewer> {
  try {
    return viewerFrom(await driver.getUser(viewer.id));
  } catch (error) {
    const isOutside = statusOf(error) === 404;
    if (!isOutside || !isManager(viewer) || manyUsers) return viewer;
  }
  try {
    const { items } = await driver.searchUsers({ limit: ALL_USERS });
    return {
      ...viewer,
      siteManagers: items
        .filter(({ roles }) => roles.some(({ role }) => role === 'Manager'))
        .map((user) => ({ ...viewerFrom(user), roles: ['Manager'] })),
    };
  } catch {
    return viewer;
  }
}
