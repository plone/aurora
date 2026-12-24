import type PloneClient from '@plone/client';
import type { User } from '@plone/types';
import {
  AUTHENTICATED_USERS,
  createUsersGroupsRestApiDriver,
  isPseudoRole,
  type UsersGroupsDriver,
  type Viewer,
} from '@plone/controlpanels';
import { restApiBackend, restApiRequest } from './restApiBackend';

/** The users and groups driver for the backend, on the server. */
export async function usersGroupsDriver(
  cli: PloneClient,
): Promise<UsersGroupsDriver> {
  return createUsersGroupsRestApiDriver(
    restApiRequest(cli),
    await restApiBackend(cli),
  );
}

/**
 * The logged-in user, as the users and groups screens need it. The user of
 * `ploneUserContext` has the first 25 groups only, so the rest is read here:
 * the screens warn before administrators lock themselves out through a group.
 */
export async function toViewer(cli: PloneClient, user: User): Promise<Viewer> {
  let groups = user.groups;
  if (groups && groups.items.length < groups.items_total) {
    const complete = await restApiRequest(cli)<User>(
      'get',
      `/@users/${encodeURIComponent(user.id)}`,
      { params: { b_size: String(groups.items_total) } },
    );
    groups = complete.groups;
  }
  return {
    id: user.id,
    roles: user.roles.filter((role) => !isPseudoRole(role)),
    // The root `admin` has no `groups`.
    groups: (groups?.items ?? [])
      .map(({ id }) => id)
      .filter((id) => id !== AUTHENTICATED_USERS),
  };
}
