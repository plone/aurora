import {
  NO_CAPABILITIES,
  type UsersGroupsCapabilities,
  type UsersGroupsDriver,
} from '../driver';
import { csvBlob, formatCsv, parseCsv, readCsvFile } from '../csv';
import { AUTHENTICATED_USERS, buildGroupIndex } from '../groupGraph';
import { groupRolesToSave, rolePatch } from '../roles';
import {
  groupNotSaved,
  toBulkFailure,
  toGroupNode,
  toGroupPage,
  toGroupSummary,
  toUserDetails,
  toUserSummary,
  type GroupResponse,
  type UserResponse,
} from '../restapi/usersGroupsService';
import type {
  BulkResult,
  GroupDetails,
  ImportResult,
  NewUser,
  PrincipalRef,
  RoleInfo,
  UserDetails,
  UserSchema,
  UsersGroupsSettings,
} from '../types';
import { mockData } from './fixtures';

export interface MockUser {
  id: string;
  username: string;
  fullname: string;
  email: string;
  /** Direct roles. */
  roles: string[];
  properties?: Record<string, unknown>;
}

export interface MockGroup {
  id: string;
  title: string;
  description: string;
  email: string;
  /** Own roles. */
  roles: string[];
  /** Direct members: user and group ids. */
  members: string[];
}

export interface UsersGroupsMockData {
  roles: RoleInfo[];
  userSchema: UserSchema;
  settings: UsersGroupsSettings;
  users: MockUser[];
  groups: MockGroup[];
}

export interface UsersGroupsMockOptions {
  /** Replaces parts of the default data. */
  data?: Partial<UsersGroupsMockData>;
  /** Over the defaults: every capability on except `exactRoles`. */
  capabilities?: Partial<UsersGroupsCapabilities>;
  /** Milliseconds every call waits. */
  latency?: number;
  /** Whom the backend refuses like Plone refuses a Site Administrator. Default `'manager'`. */
  actingAs?: 'manager' | 'siteAdministrator';
}

/** The mock driver, and what tests can read of what it did. */
export type UsersGroupsMockDriver = UsersGroupsDriver & {
  /** The options of every `deleteUsers` call. */
  deleteUsersCalls: Array<{
    ids: string[];
    deleteLocalRoles?: boolean;
    deleteMemberAreas?: boolean;
  }>;
};

const clone = <T>(value: T): T => structuredClone(value);

/** Plone's refusals, as the REST driver sees them. */
const fail = (status: number, message: string) =>
  Object.assign(new Error(message), { status });

const unique = (values: Iterable<string>) => [...new Set(values)].sort();

/**
 * What plone.restapi 10.3.0 stores for a role patch: `effective - false +
 * true`, as direct roles. For tests.
 */
export function storedRolesAfterPatch(
  effective: readonly string[],
  patch: Readonly<Record<string, boolean>>,
): string[] {
  return unique([
    ...effective.filter((role) => patch[role] !== false),
    ...Object.keys(patch).filter((role) => patch[role]),
  ]);
}

const DEFAULT_CAPABILITIES: UsersGroupsCapabilities = {
  ...NO_CAPABILITIES,
  passwordReset: true,
  setPassword: true,
  localRolesCleanup: true,
  csvExport: true,
  csvImport: true,
  nestedGroups: true,
};

/**
 * A users and groups driver in memory, for tests and stories. It behaves like
 * plone.restapi 10.3.0 where the screens depend on it: roles are inherited
 * through groups, a role patch is `effective - false + true`, `POST @users`
 * ignores `groups`, and a Site Administrator is refused what Plone refuses
 * them. Answers are copies.
 */
export function createUsersGroupsMockDriver(
  options: UsersGroupsMockOptions = {},
): UsersGroupsMockDriver {
  const data = clone({ ...mockData, ...options.data });
  const capabilities = { ...DEFAULT_CAPABILITIES, ...options.capabilities };
  const siteAdmin = options.actingAs === 'siteAdministrator';
  const delay = () =>
    new Promise<void>((resolve) => setTimeout(resolve, options.latency ?? 0));
  const deleteUsersCalls: UsersGroupsMockDriver['deleteUsersCalls'] = [];

  // The state.
  const groupById = (id: string) => data.groups.find((g) => g.id === id);
  const userById = (id: string) => data.users.find((u) => u.id === id);
  const groupParents = (id: string) =>
    data.groups.filter((g) => g.members.includes(id)).map((g) => g.id);
  /** Every group `id` (a user or group) is in, through any chain. */
  const groupsOf = (id: string): string[] => {
    const found = new Set<string>();
    const queue = groupParents(id);
    while (queue.length) {
      const group = queue.pop() as string;
      if (found.has(group)) continue;
      found.add(group);
      queue.push(...groupParents(group));
    }
    return [...found];
  };
  /** The group's roles as Plone reports them: its own and its parents'. */
  const reportedGroupRoles = (id: string) =>
    id === AUTHENTICATED_USERS
      ? []
      : unique([id, ...groupsOf(id)].flatMap((g) => groupById(g)?.roles ?? []));
  const effectiveRoles = (user: MockUser) =>
    unique([
      ...user.roles,
      ...groupsOf(user.id).flatMap((g) => groupById(g)?.roles ?? []),
    ]);
  const grantsManager = (groupId: string) =>
    reportedGroupRoles(groupId).includes('Manager');

  // What Plone would answer.
  const userResponse = (user: MockUser): UserResponse => ({
    '@id': `/@users/${user.id}`,
    id: user.id,
    username: user.username,
    fullname: user.fullname || null,
    email: user.email || null,
    roles: effectiveRoles(user),
    ...(user.id === 'admin'
      ? {}
      : {
          groups: {
            items_total: groupsOf(user.id).length + 1,
            // Like Plone: the id where the title should be, and `AuthenticatedUsers`.
            items: [AUTHENTICATED_USERS, ...groupsOf(user.id).sort()].map(
              (id) => ({ id, title: id }),
            ),
          },
        }),
    ...user.properties,
  });
  const groupResponse = (group: MockGroup): GroupResponse => ({
    '@id': `/@groups/${group.id}`,
    id: group.id,
    groupname: group.id,
    title: group.title || null,
    description: group.description || null,
    email: group.email || null,
    roles: [...reportedGroupRoles(group.id), 'Authenticated'],
    members: { items_total: group.members.length, items: [...group.members] },
  });
  const groupInfo = () =>
    new Map(
      data.groups.map((g) => [
        g.id,
        { title: g.title || g.id, roles: reportedGroupRoles(g.id) },
      ]),
    );

  const requireUser = (id: string) => {
    const user = userById(id);
    if (!user) throw fail(404, `Resource not found: /@users/${id}`);
    return user;
  };
  const requireGroup = (id: string) => {
    const group = groupById(id);
    if (!group) throw fail(404, `Resource not found: /@groups/${id}`);
    return group;
  };

  const detailsOf = (user: MockUser): UserDetails =>
    toUserDetails(userResponse(user), groupInfo());

  /** `PATCH @groups/{id}` with `users`: unknown principals are ignored. */
  function changeMembersNow(groupId: string, changes: Record<string, boolean>) {
    const group = groupById(groupId);
    if (!group) {
      throw fail(400, 'Trying to update a non-existing group.');
    }
    if (
      siteAdmin &&
      Object.values(changes).some(Boolean) &&
      grantsManager(groupId)
    ) {
      throw fail(
        400,
        "You don't have permission to add members to a group that gives the Manager role.",
      );
    }
    for (const [principal, member] of Object.entries(changes)) {
      if (!userById(principal) && !groupById(principal)) continue;
      group.members = member
        ? unique([...group.members, principal])
        : group.members.filter((m) => m !== principal);
    }
  }

  function patchRoles(user: MockUser, roles: Record<string, boolean>) {
    const details = detailsOf(user);
    const patch = rolePatch(details.roles, roles, capabilities.exactRoles);
    if (Object.keys(patch).length === 0) return;
    const before = effectiveRoles(user);
    const stored = storedRolesAfterPatch(before, patch);
    if (
      siteAdmin &&
      before.includes('Manager') !== stored.includes('Manager')
    ) {
      throw fail(403, "You can't update this user");
    }
    user.roles = stored;
  }

  function updateUserNow(
    id: string,
    changes: {
      properties?: Record<string, unknown>;
      roles?: Record<string, boolean>;
    },
  ) {
    const user = requireUser(id);
    const { properties = {}, roles } = changes;
    // Like Plone: email and password of a Manager are refused. Roles are
    // refused only when Manager is added or dropped (see `patchRoles`).
    if (
      siteAdmin &&
      effectiveRoles(user).includes('Manager') &&
      ('email' in properties || 'password' in properties)
    ) {
      throw fail(403, "You can't update this user");
    }
    if (roles) patchRoles(user, roles);
    for (const [key, value] of Object.entries(properties)) {
      if (key === 'fullname' || key === 'email')
        user[key] = String(value ?? '');
      else if (key !== 'password') {
        user.properties = { ...user.properties, [key]: value };
      }
    }
  }

  function bulk(ids: readonly string[], run: (id: string) => void): BulkResult {
    const result: BulkResult = { succeeded: [], failed: [], skipped: [] };
    for (const id of ids) {
      try {
        run(id);
        result.succeeded.push(id);
      } catch (error) {
        result.failed.push(toBulkFailure(id, error));
      }
    }
    return result;
  }

  /** `POST @users`, without the groups. */
  function addUser(input: Omit<NewUser, 'groups'>): string {
    const id =
      input.username ||
      (data.settings.useEmailAsLogin ? input.email : '') ||
      input.email.split('@')[0];
    if (userById(id)) throw fail(400, 'The username is already in use.');
    data.users.push({
      id,
      username: id,
      fullname: input.fullname ?? '',
      email: input.email,
      roles: input.roles.length ? [...input.roles] : ['Member'],
      properties: input.properties,
    });
    return id;
  }

  const refuseRolesAtCreation = (roles: readonly string[]) => {
    if (
      siteAdmin &&
      roles.some((role) => role !== 'Site Administrator' && role !== 'Member')
    ) {
      throw fail(401, 'Too many roles specified.');
    }
  };

  function exportNow() {
    return formatCsv([
      ['id', 'username', 'fullname', 'email', 'roles', 'groups'],
      ...data.users.map((user) => [
        user.id,
        user.username,
        user.fullname,
        user.email,
        effectiveRoles(user).join(', '),
        [AUTHENTICATED_USERS, ...groupsOf(user.id).sort()]
          .slice(0, 25)
          .join(', '),
      ]),
    ]);
  }

  function importNow(text: string): ImportResult {
    const [header, ...records] = parseCsv(text);
    const names = header?.cells ?? [];
    const rows = records.map(({ line, cells }) => ({
      line,
      values: Object.fromEntries(names.map((name, i) => [name, cells[i]])),
    }));
    const listOf = (value = '') =>
      value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
    const result: ImportResult = {
      rows: [],
      validationErrors: [],
      groups: { succeeded: [], failed: [], skipped: [] },
    };
    if (rows.some(({ values }) => !values.email)) {
      result.validationErrors.push({
        line: null,
        column: 'email',
        message: "Property 'Email' is required.",
        blocking: true,
      });
      return result;
    }
    // Like Plone: a refused role stops the whole file.
    rows.forEach(({ values }) => refuseRolesAtCreation(listOf(values.roles)));
    const members = new Map<string, string[]>();
    for (const { line, values } of rows) {
      const { username, email, fullname, roles, groups } = values;
      try {
        const userId = addUser({
          username,
          email,
          fullname,
          roles: listOf(roles),
          sendPasswordReset: false,
        });
        for (const group of listOf(groups)) {
          members.set(group, [...(members.get(group) ?? []), userId]);
        }
        result.rows.push({ line, userId });
      } catch (error) {
        result.rows.push({ line, error: (error as Error).message });
      }
    }
    result.groups = bulk([...members.keys()], (group) =>
      changeMembersNow(
        group,
        Object.fromEntries((members.get(group) ?? []).map((id) => [id, true])),
      ),
    );
    return result;
  }

  const refuseManagerAssignment = (roles: readonly string[]) => {
    if (siteAdmin && roles.includes('Manager')) {
      throw fail(
        400,
        "You don't have permission to assign a 'Manager' role to a group.",
      );
    }
  };

  /** Runs `body` after the latency, with copies of what it returns. */
  const call =
    <A extends unknown[], R>(body: (...args: A) => R) =>
    async (...args: A): Promise<Awaited<R>> => {
      await delay();
      return clone(await body(...args));
    };

  const driver: UsersGroupsMockDriver = {
    capabilities,
    deleteUsersCalls,

    getSettings: call(() => data.settings),
    listRoles: call(() => data.roles),
    getUserSchema: call(() => data.userSchema),

    searchUsers: call(({ search, groups = [], limit = 25 }) => {
      const needle = search?.toLowerCase();
      const found = data.users
        // Plone's own `admin` is outside the site: in no list of users.
        .filter((user) => user.id !== 'admin')
        .filter(
          (user) =>
            !needle ||
            [user.id, user.username, user.fullname, user.email].some((text) =>
              text.toLowerCase().includes(needle),
            ),
        )
        .filter(
          (user) =>
            groups.length === 0 ||
            groupsOf(user.id).some((group) => groups.includes(group)),
        )
        .sort((a, b) => a.fullname.localeCompare(b.fullname));
      // With many groups no group is loaded, like the REST driver.
      const info = data.settings.manyGroups ? undefined : groupInfo();
      return {
        items: found
          .slice(0, limit)
          .map((user) => toUserSummary(userResponse(user), info)),
        mayHaveMore: found.length > limit,
      };
    }),

    getUser: call((id) => detailsOf(requireUser(id))),

    createUser: call((input) => {
      refuseRolesAtCreation(input.roles);
      const id = addUser(input);
      // `POST @users` ignores `groups`: they're added one by one afterwards.
      const memberships = bulk(input.groups, (group) =>
        changeMembersNow(group, { [id]: true }),
      );
      return { user: detailsOf(requireUser(id)), memberships };
    }),

    updateUser: call((id, changes) => updateUserNow(id, changes)),

    changeMemberships: call((userId, changes) =>
      bulk(Object.keys(changes), (group) =>
        changeMembersNow(group, { [userId]: changes[group] }),
      ),
    ),

    setUsersRoles: call((ids, roles) =>
      bulk(ids, (id) => updateUserNow(id, { roles })),
    ),

    deleteUsers: call((ids, deleteOptions = {}) => {
      deleteUsersCalls.push({ ids: [...ids], ...deleteOptions });
      return bulk(ids, (id) => {
        const user = requireUser(id);
        if (siteAdmin && effectiveRoles(user).includes('Manager')) {
          throw fail(400, "You don't have permission to delete this user.");
        }
        data.users = data.users.filter((u) => u.id !== id);
        for (const group of data.groups) {
          group.members = group.members.filter((m) => m !== id);
        }
      });
    }),

    ...(capabilities.passwordReset
      ? {
          resetPassword: call((id: string) => {
            requireUser(id);
          }),
          resetPasswords: call((ids: string[]) =>
            bulk(ids, (id) => requireUser(id)),
          ),
        }
      : {}),

    // Files can't be copied like the other answers.
    ...(capabilities.csvExport
      ? {
          exportUsersCsv: async () => {
            await delay();
            return csvBlob(exportNow());
          },
        }
      : {}),
    ...(capabilities.csvImport
      ? {
          importUsersCsv: async (file: Blob) => {
            await delay();
            return importNow(await readCsvFile(file));
          },
        }
      : {}),

    searchGroups: call(({ search, limit = 25 }) =>
      toGroupPage(
        data.groups.map((group) => toGroupSummary(groupResponse(group))),
        search,
        limit,
        true,
      ),
    ),

    getGroup: call((id, { membersLimit = 100 } = {}): GroupDetails => {
      const group = requireGroup(id);
      const members: PrincipalRef[] = group.members
        .slice(0, membersLimit)
        .map((member) => {
          const found = groupById(member);
          return found
            ? { id: member, title: found.title || member, type: 'group' }
            : {
                id: member,
                title: userById(member)?.fullname || member,
                type: 'user',
              };
        });
      return {
        ...toGroupSummary(groupResponse(group)),
        memberCount: group.members.length,
        members,
        mayHaveMoreMembers: group.members.length > members.length,
      };
    }),

    listGroupGraph: call(() => {
      const ids = new Set(data.groups.map((group) => group.id));
      return data.groups.map((group) => toGroupNode(groupResponse(group), ids));
    }),

    createGroup: call((input) => {
      if (groupById(input.id)) throw fail(400, 'The group already exists.');
      refuseManagerAssignment(input.roles);
      data.groups.push({
        id: input.id,
        title: input.title,
        description: input.description ?? '',
        email: input.email ?? '',
        roles: [...input.roles],
        members: [],
      });
      return toGroupSummary(groupResponse(requireGroup(input.id)));
    }),

    updateGroup: call((id, changes) => {
      const group = requireGroup(id);
      let rolesToSave: string[] | undefined;
      let removedOwnRoles: string[] = [];
      if (changes.roles) {
        const index = buildGroupIndex(
          data.groups.map((g) =>
            toGroupNode(
              groupResponse(g),
              new Set(data.groups.map((other) => other.id)),
            ),
          ),
        );
        rolesToSave = groupRolesToSave(id, changes.roles, index);
        removedOwnRoles = group.roles.filter(
          (role) => !rolesToSave?.includes(role),
        );
        refuseManagerAssignment(rolesToSave);
        refuseManagerAssignment(removedOwnRoles);
        group.roles = rolesToSave;
      }
      if (changes.title !== undefined) group.title = changes.title;
      if (changes.description !== undefined) {
        group.description = changes.description;
      }
      // Like plone.restapi 10.3.0: an empty email is ignored, and the answer
      // is a success (plone/plone.restapi#2105).
      if (changes.email) group.email = changes.email;
      const saved = toGroupSummary(groupResponse(group));
      return {
        group: saved,
        notSaved: groupNotSaved(
          changes,
          saved,
          rolesToSave && { rolesToSave, removedOwnRoles },
        ),
      };
    }),

    deleteGroups: call((ids) =>
      bulk(ids, (id) => {
        requireGroup(id);
        if (siteAdmin && grantsManager(id)) {
          throw fail(400, "You don't have permission to delete this group.");
        }
        data.groups = data.groups.filter((g) => g.id !== id);
        for (const group of data.groups) {
          group.members = group.members.filter((m) => m !== id);
        }
      }),
    ),

    changeMembers: call((groupId, changes) => {
      if (Object.keys(changes).length > 0) changeMembersNow(groupId, changes);
    }),
  };

  return driver;
}
