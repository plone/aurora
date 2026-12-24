import { statusOf } from '../shared/restapi/request';
import type { UsersGroupsDriver } from './driver';
import { isManager, viewerFrom } from './permissions';
import type { UsersGroupsSettings, Viewer } from './types';

/** Every user: only without "many users". */
const ALL_USERS = 10_000;

export interface LoadViewerOptions extends Pick<
  UsersGroupsSettings,
  'manyUsers'
> {
  /**
   * Whether what's on screen can take the Manager role from someone. Without
   * it, the site's Managers aren't looked for: that lists every user.
   */
  concernsManagers?: () => boolean | Promise<boolean>;
}

/**
 * The viewer as they are now: what they change here may change them. Plone's
 * own `admin` is outside the site: a real Plone finds it all the same, but
 * without groups. It's the only one who could take the last Manager of the
 * site away (any other viewer can't lock themselves out), so for it this also
 * finds the Managers, unless the site has too many users to list.
 */
export async function loadViewer(
  driver: UsersGroupsDriver,
  viewer: Viewer,
  { manyUsers, concernsManagers }: LoadViewerOptions,
): Promise<Viewer> {
  let current = viewer;
  try {
    const user = await driver.getUser(viewer.id);
    current = viewerFrom(user);
    if (!user.isOutsideSite) return current;
  } catch (error) {
    if (statusOf(error) !== 404) return viewer;
  }
  if (!isManager(current) || manyUsers) return current;
  try {
    if (concernsManagers && !(await concernsManagers())) return current;
    const { items } = await driver.searchUsers({ limit: ALL_USERS });
    return {
      ...current,
      siteManagers: items
        .filter(
          ({ id, roles }) =>
            id !== current.id && roles.some(({ role }) => role === 'Manager'),
        )
        .map((user) => ({ ...viewerFrom(user), roles: ['Manager'] })),
    };
  } catch {
    return current;
  }
}
