import {
  NO_USERS_GROUPS_CAPABILITIES,
  withQuery,
  type UsersGroupsCapabilities,
  type UsersGroupsDriver,
} from '@plone/controlpanels';

/** Where the driver's resource routes live (see `routes/api/usersGroups.tsx`). */
const API = '/@users-groups';

/** Fails with the message and the status, which the screens' messages follow. */
async function request<T>(path: string): Promise<T> {
  const response = await fetch(path, {
    headers: { Accept: 'application/json' },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw Object.assign(
      new Error(body?.message || `${response.status} ${response.statusText}`),
      { status: response.status },
    );
  }
  return body as T;
}

// The panel is read-only so far (plone/aurora#479): each change comes with
// the screen that makes it, and its resource route.
const notYet = () =>
  Promise.reject(new Error('Changing users and groups is not available yet'));

/**
 * The users and groups control panel's driver in Aurora. It calls Aurora's
 * `@users-groups` resource routes, which run `@plone/controlpanels`'
 * plone.restapi driver on the server, with the user's credentials.
 *
 * The capabilities depend on the backend (see `restApiBackend`), and the
 * route loader passes them.
 */
export function createUsersGroupsAuroraDriver(
  capabilities: UsersGroupsCapabilities = NO_USERS_GROUPS_CAPABILITIES,
): UsersGroupsDriver {
  const path = (kind: 'users' | 'groups', id: string) =>
    `${API}/${kind}/${encodeURIComponent(id)}`;

  return {
    capabilities,

    getSettings: () => request(`${API}/@settings`),
    listRoles: () => request(`${API}/@roles`),
    getUserSchema: () => request(`${API}/@user-schema`),

    searchUsers: ({ search, groups = [], limit }) =>
      request(
        withQuery(`${API}/users`, [
          ['search', search || undefined],
          ...groups.map((group) => ['group', group] as const),
          ['limit', limit],
        ]),
      ),
    getUser: (id) => request(path('users', id)),
    createUser: notYet,
    updateUser: notYet,
    changeMemberships: notYet,
    setUsersRoles: notYet,
    deleteUsers: notYet,
    ...(capabilities.passwordReset
      ? { resetPassword: notYet, resetPasswords: notYet }
      : {}),

    searchGroups: ({ search, limit }) =>
      request(
        withQuery(`${API}/groups`, [
          ['search', search || undefined],
          ['limit', limit],
        ]),
      ),
    getGroup: (id, { membersLimit } = {}) =>
      request(withQuery(path('groups', id), [['members', membersLimit]])),
    listGroupGraph: () => request(`${API}/@group-graph`),
    createGroup: notYet,
    updateGroup: notYet,
    deleteGroups: notYet,
    changeMembers: notYet,
  };
}
