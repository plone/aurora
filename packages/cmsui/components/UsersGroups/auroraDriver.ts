import {
  NO_USERS_GROUPS_CAPABILITIES,
  withQuery,
  type UsersGroupsCapabilities,
  type UsersGroupsDriver,
} from '@plone/controlpanels';

/** Where the driver's resource routes live (see `routes/api/usersGroups.tsx`). */
const API = '/@users-groups';

/** Fails with the message and the status, which the screens' messages follow. */
async function request<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    headers: {
      Accept: 'application/json',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined
      ? {}
      : { method: 'POST', body: JSON.stringify(body) }),
  });
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw Object.assign(
      new Error(answer?.message || `${response.status} ${response.statusText}`),
      { status: response.status },
    );
  }
  return answer as T;
}

// plone/aurora#479: each change comes with the screen that makes it, and its
// resource route.
const notYet = () =>
  Promise.reject(new Error('This change is not available yet'));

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
    createUser: (user) => request(`${API}/@create-user`, { user }),
    updateUser: async (id, changes) => {
      await request(`${API}/@update-user`, { id, changes });
    },
    changeMemberships: (id, changes) =>
      request(`${API}/@change-memberships`, { id, changes }),
    setUsersRoles: notYet,
    deleteUsers: (ids, options) =>
      request(`${API}/@delete-users`, { ids, options }),
    ...(capabilities.passwordReset
      ? {
          resetPassword: async (id: string) => {
            await request(`${API}/@reset-password`, { id });
          },
          resetPasswords: notYet,
        }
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
    createGroup: (group) => request(`${API}/@create-group`, { group }),
    updateGroup: (id, changes) =>
      request(`${API}/@update-group`, { id, changes }),
    deleteGroups: (ids) => request(`${API}/@delete-groups`, { ids }),
    changeMembers: async (id, changes) => {
      await request(`${API}/@change-members`, { id, changes });
    },
  };
}
