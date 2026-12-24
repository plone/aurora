import type { UsersGroupsDriver } from '../driver';
import { csvBlob, formatCsv, parseCsv, readCsvFile } from '../csv';
import { buildGroupIndex } from '../groupGraph';
import {
  groupRolesToSave,
  isPseudoRole,
  rolePatch,
  splitRoles,
} from '../roles';
import type {
  BulkFailure,
  BulkResult,
  CreateUserResult,
  GroupDetails,
  GroupNode,
  PrincipalRef,
  ImportResult,
  RoleInfo,
  UpdateGroupResult,
  UserDetails,
  UserSummary,
  UsersGroupsSettings,
} from '../types';
import {
  groupNotSaved,
  toBulkFailure,
  toBulkResult,
  toCsvProblems,
  toGroupNode,
  toGroupPage,
  toGroupSummary,
  toRoleInfos,
  toSettings,
  toUserDetails,
  toUserSchema,
  toUserSummary,
  toUsersGroupsCapabilities,
  userGroupIds,
  type GroupResponse,
  type UserResponse,
  type UserSchemaResponse,
  type UsersGroupsBackend,
  type UsersImportResponse,
  type UsersListResponse,
} from './usersGroupsService';
import {
  bodyOf,
  statusOf,
  withQuery,
  wrapRequest,
  type RestApiRequest,
} from '../../shared/restapi/request';
import { settleAll } from '../../shared/settleAll';

const CONCURRENCY = 4;
const LIST_B_SIZE = 500;
const DEFAULT_LIMIT = 25;
const MEMBERS_LIMIT = 100;
const RESERVED_PROPERTIES = [
  'groups',
  'roles',
  'password',
  'sendPasswordReset',
  'username',
  'email',
];

const userPath = (id: string) => `/@users/${encodeURIComponent(id)}`;
/** What was already taken off each user or group that is to be deleted. */
type Cleared = Map<string, { roles: boolean; groups: string[] }>;

const nothingCleared = (ids: readonly string[]): Cleared =>
  new Map(ids.map((id) => [id, { roles: false, groups: [] }]));

/** The answer, or `undefined` for something that doesn't exist (404). */
async function optional<T>(answer: Promise<T>): Promise<T | undefined> {
  try {
    return await answer;
  } catch (error) {
    if (statusOf(error) === 404) return undefined;
    throw error;
  }
}

const groupPath = (id: string) => `/@groups/${encodeURIComponent(id)}`;

type GroupInfo = Map<string, { title: string; roles: string[] }>;

/**
 * The users and groups driver for plone.restapi. Aurora runs it on the
 * server, Volto in the browser.
 *
 * `POST @users` ignores `groups`, so a new user's groups are added one
 * `PATCH @groups` at a time. Roles are only ever written through `rolePatch`
 * and `groupRolesToSave`: plone.restapi would turn inherited roles into
 * direct ones.
 */
export function createUsersGroupsRestApiDriver(
  send: RestApiRequest,
  backend: UsersGroupsBackend,
): UsersGroupsDriver {
  // Fails with plone.restapi's message, and the status.
  const request = wrapRequest(send);
  const capabilities = toUsersGroupsCapabilities(backend);

  // One per driver: Aurora builds a driver per request and Volto keeps it for
  // the session (a changed `many_groups` is picked up on reload). The latest
  // call's promise wins, and a failed one is dropped.
  let settingsPromise: Promise<UsersGroupsSettings> | undefined;
  const loadSettings = () => {
    const promise = Promise.all([
      request<{ data: Record<string, unknown> }>(
        'get',
        '/@controlpanels/usergroup',
      ),
      request<{ data: Record<string, unknown> }>(
        'get',
        '/@controlpanels/security',
      ),
    ]).then(([usergroup, security]) => toSettings(usergroup, security));
    settingsPromise = promise;
    promise.catch(() => {
      if (settingsPromise === promise) settingsPromise = undefined;
    });
    return promise;
  };
  const settings = () => settingsPromise ?? loadSettings();

  const groupInfoOf = (group: GroupResponse) =>
    [
      group.id,
      {
        title: group.title || group.id,
        roles: group.roles.filter((role) => !isPseudoRole(role)),
      },
    ] as const;

  const listGroups = () => request<GroupResponse[]>('get', '/@groups');

  /** Titles and roles of the groups `ids`. */
  async function groupInfo(ids: readonly string[]): Promise<GroupInfo> {
    if (ids.length === 0) return new Map();
    if (!(await settings()).manyGroups) {
      return new Map((await listGroups()).map(groupInfoOf));
    }
    const settled = await settleAll(
      ids,
      (id) => request<GroupResponse>('get', groupPath(id)),
      { concurrency: CONCURRENCY },
    );
    // A missing group no longer exists. Any other failure rejects: a role
    // split without one of the groups could write its roles as direct ones.
    const failure = settled.failed.find(({ error }) => statusOf(error) !== 404);
    if (failure) throw failure.error;
    return new Map(settled.succeeded.map(({ value }) => groupInfoOf(value)));
  }

  /** The user with all their groups. */
  async function readUser(id: string): Promise<UserResponse> {
    const path = userPath(id);
    let user = await request<UserResponse>(
      'get',
      withQuery(path, [['b_size', LIST_B_SIZE]]),
    );
    const total = user.groups?.items_total ?? 0;
    if ((user.groups?.items.length ?? 0) < total) {
      user = await request<UserResponse>(
        'get',
        withQuery(path, [['b_size', total]]),
      );
    }
    return user;
  }

  /** `known`: the groups, already loaded (a bulk change loads them once). */
  async function getUser(id: string, known?: GroupInfo): Promise<UserDetails> {
    const user = await readUser(id);
    return toUserDetails(user, known ?? (await groupInfo(userGroupIds(user))));
  }

  /**
   * Reads the user again and patches their roles safely. The answer is
   * whether all of `roles` could be applied: a role that comes from a group
   * can't be taken off the user.
   */
  async function patchUser(
    id: string,
    properties: Record<string, unknown> | undefined,
    roles: Record<string, boolean> | undefined,
    known?: GroupInfo,
  ): Promise<boolean> {
    const body: Record<string, unknown> = { ...properties };
    let isApplied = true;
    if (roles && Object.keys(roles).length > 0) {
      const user = await getUser(id, known);
      const patch = rolePatch(user.roles, roles, capabilities.exactRoles);
      if (Object.keys(patch).length > 0) body.roles = patch;
      isApplied = !user.roles.some(
        ({ role, direct }) => roles[role] === false && !direct,
      );
    }
    if (Object.keys(body).length > 0) {
      await request('patch', userPath(id), { data: body });
    }
    return isApplied;
  }

  const bulk = async (
    ids: readonly string[],
    run: (id: string) => Promise<unknown>,
  ): Promise<BulkResult> =>
    toBulkResult(
      await settleAll(ids, run, { concurrency: CONCURRENCY }),
      (id) => id,
    );

  const patchMembers = (groupId: string, users: Record<string, boolean>) =>
    request('patch', groupPath(groupId), { data: { users } });

  async function exportUsersCsv(): Promise<Blob> {
    const text = await request<unknown>('get', '/@users', {
      headers: { Accept: 'text/csv' },
    });
    if (typeof text !== 'string') throw new Error('No CSV file received');
    return csvBlob(text);
  }

  async function importUsersCsv(file: Blob): Promise<ImportResult> {
    const [header, ...rows] = parseCsv(await readCsvFile(file));
    const groupsAt = header?.cells.indexOf('groups') ?? -1;
    // `POST @users` ignores the groups, so they are added afterwards.
    const form = new FormData();
    form.append(
      'file',
      csvBlob(
        formatCsv(
          (header ? [header, ...rows] : []).map(({ cells }) =>
            cells.filter((_, i) => i !== groupsAt),
          ),
        ),
      ),
      'users.csv',
    );
    let answer: UsersImportResponse;
    try {
      answer = await request('post', '/@users', { data: form });
    } catch (error) {
      // The status is the last row's: the others may have been created.
      const body = bodyOf(error);
      const validationErrors = toCsvProblems(body);
      if (validationErrors) {
        return {
          rows: [],
          validationErrors,
          groups: { succeeded: [], failed: [], skipped: [] },
        };
      }
      if (!Array.isArray((body as UsersImportResponse)?.items)) throw error;
      answer = body as UsersImportResponse;
    }

    const members = new Map<string, Record<string, boolean>>();
    const results = rows.map(({ line, cells }, i) => {
      const { id, error } = answer.items[i] ?? {};
      if (!id) return { line, error: error?.message ?? '' };
      const groups = (groupsAt < 0 ? '' : (cells[groupsAt] ?? '')).split(',');
      for (const group of groups.map((name) => name.trim()).filter(Boolean)) {
        members.set(group, { ...members.get(group), [id]: true });
      }
      return { line, userId: id };
    });
    return {
      rows: results,
      validationErrors: [],
      groups: await bulk([...members.keys()], (group) =>
        patchMembers(group, members.get(group) ?? {}),
      ),
    };
  }

  /** Every group with all its members: the listing, completing the groups it cut. */
  async function listGroupsComplete(): Promise<GroupResponse[]> {
    const groups = await listGroups();
    // The listing pages `members` at 25 and refuses `b_size` (not reported
    // upstream yet): the cut groups are read one by one.
    const cut = groups.filter(
      (group) =>
        group.members && group.members.items.length < group.members.items_total,
    );
    const settled = await settleAll(
      cut,
      (group) =>
        request<GroupResponse>(
          'get',
          withQuery(groupPath(group.id), [
            ['b_size', group.members?.items_total],
          ]),
        ),
      { concurrency: CONCURRENCY },
    );
    // A group deleted since the listing is left out of the graph.
    const failure = settled.failed.find(({ error }) => statusOf(error) !== 404);
    if (failure) throw failure.error;
    const gone = new Set(settled.failed.map(({ item }) => item.id));
    const complete = new Map(
      settled.succeeded.map(({ value }) => [value.id, value]),
    );
    return groups
      .filter((group) => !gone.has(group.id))
      .map((group) => complete.get(group.id) ?? group);
  }

  async function listGroupGraph(): Promise<GroupNode[]> {
    const groups = await listGroupsComplete();
    const ids = new Set(groups.map((group) => group.id));
    return groups.map((group) => toGroupNode(group, ids));
  }

  /** One change per group, one group at a time. */
  async function changeMemberships(
    userId: string,
    changes: Record<string, boolean>,
  ): Promise<BulkResult> {
    return toBulkResult(
      await settleAll(
        Object.entries(changes),
        ([group, member]) => patchMembers(group, { [userId]: member }),
        { concurrency: CONCURRENCY, key: ([group]) => group },
      ),
      ([group]) => group,
    );
  }

  /**
   * Takes the principals (users or groups) out of every group in `allGroups`
   * that has them, with one PATCH per group: only those groups get a change
   * (Plone ignores removing a non-member anyway). Skips the ones that failed
   * already, and records in `failed` and `cleared` how it went.
   */
  async function leaveGroups(
    ids: readonly string[],
    allGroups: readonly GroupResponse[],
    failed: Map<string, unknown>,
    cleared: Cleared,
  ): Promise<void> {
    const remaining = ids.filter((id) => !failed.has(id));
    const byGroup = new Map<string, string[]>();
    for (const group of allGroups) {
      const members = group.members?.items ?? [];
      const inside = remaining.filter((id) => members.includes(id));
      if (inside.length > 0) byGroup.set(group.id, inside);
    }
    const removal = await settleAll(
      [...byGroup.keys()],
      async (group) => {
        const principals = byGroup.get(group) as string[];
        try {
          await patchMembers(
            group,
            Object.fromEntries(principals.map((id) => [id, false])),
          );
        } catch (error) {
          // A group deleted meanwhile has no member left to remove.
          if (statusOf(error) === 404) return;
          throw error;
        }
        for (const id of principals) cleared.get(id)?.groups.push(group);
      },
      { concurrency: CONCURRENCY },
    );
    for (const { item: group, error } of removal.failed) {
      for (const id of byGroup.get(group) ?? []) {
        if (!failed.has(id)) failed.set(id, error);
      }
    }
  }

  const deletionResult = (
    ids: readonly string[],
    failed: ReadonlyMap<string, unknown>,
    cleared: Cleared,
  ): BulkResult => ({
    succeeded: ids.filter((id) => !failed.has(id)),
    failed: ids
      .filter((id) => failed.has(id))
      .map((id): BulkFailure => {
        const failure = toBulkFailure(id, failed.get(id));
        const done = cleared.get(id);
        // Say what was already taken off the user or group.
        return done && (done.roles || done.groups.length > 0)
          ? { ...failure, kind: 'partiallyCleared', cleared: done }
          : failure;
      }),
    skipped: [],
  });

  const driver: UsersGroupsDriver = {
    capabilities,

    getSettings: loadSettings,

    async listRoles(): Promise<RoleInfo[]> {
      return toRoleInfos(
        await request<Array<{ id: string; title?: string }>>('get', '/@roles'),
      );
    },

    async getUserSchema() {
      return toUserSchema(
        await request<UserSchemaResponse>('get', '/@userschema'),
      );
    },

    async searchUsers({ search, groups = [], limit = DEFAULT_LIMIT }) {
      const { manyGroups } = await settings();
      const answer = await request<UsersListResponse>(
        'get',
        withQuery('/@users', [
          // `search` matches login, full name and email; `query` only the id.
          ['search', search || undefined],
          ...groups.map((group) => ['groups-filter:list', group] as const),
          // One more than asked, to know whether there are more.
          ['limit', limit + 1],
          ['b_size', LIST_B_SIZE],
        ]),
      );
      const users = answer.items.slice(0, limit);
      // With many groups, no group is loaded: the user list shows group ids
      // and effective roles (plone/plone.restapi#2104).
      const info = manyGroups
        ? undefined
        : await groupInfo([...new Set(users.flatMap(userGroupIds))]);
      const items: UserSummary[] = users.map((user) =>
        toUserSummary(user, info),
      );
      return { items, mayHaveMore: answer.items.length > limit };
    },

    getUser,

    async createUser(user): Promise<CreateUserResult> {
      // Reserved keys never come in through the properties: Plone would store
      // `groups` as a property, and the rest is sent explicitly below.
      const properties = Object.fromEntries(
        Object.entries(user.properties ?? {}).filter(
          ([key]) => !RESERVED_PROPERTIES.includes(key),
        ),
      );
      const body: Record<string, unknown> = {
        ...properties,
        ...(user.username ? { username: user.username } : {}),
        email: user.email,
        ...(user.fullname ? { fullname: user.fullname } : {}),
        // Without roles Plone gives `Member`. Never `groups`: it ignores them.
        ...(user.roles.length ? { roles: user.roles } : {}),
        ...(user.password
          ? { password: user.password }
          : user.sendPasswordReset
            ? { sendPasswordReset: true }
            : {}),
      };
      const created = await request<{ id: string }>('post', '/@users', {
        data: body,
      });
      const settled = await settleAll(
        user.groups,
        (group) => patchMembers(group, { [created.id]: true }),
        { concurrency: CONCURRENCY, key: (group) => group },
      );
      const memberships = toBulkResult(settled, (group) => group);
      let read: UserDetails;
      try {
        read = await getUser(created.id);
      } catch (error) {
        // The user exists: report them as created, with what we know.
        const failure = toBulkFailure(created.id, error);
        return {
          user: {
            id: created.id,
            username: user.username || created.id,
            fullname: user.fullname ?? '',
            email: user.email,
            roles: splitRoles(user.roles.length ? user.roles : ['Member'], [], {
              unresolved: true,
            }),
            rolesResolved: false,
            groups: memberships.succeeded.map((id) => ({ id, title: id })),
            properties,
          },
          memberships,
          warning: {
            kind: 'notReread',
            status: failure.status,
            details: failure.details,
          },
        };
      }
      // Plone ignores unknown principals and answers 204 anyway.
      const missing = memberships.succeeded.filter(
        (group) => !read.groups.some((ref) => ref.id === group),
      );
      memberships.succeeded = memberships.succeeded.filter(
        (group) => !missing.includes(group),
      );
      memberships.failed.push(
        ...missing.map((id): BulkFailure => ({
          id,
          status: undefined,
          details: '',
          kind: 'notApplied',
        })),
      );
      return { user: read, memberships };
    },

    async updateUser(id, changes) {
      await patchUser(id, changes.properties, changes.roles);
    },

    changeMemberships,

    async setUsersRoles(ids, roles) {
      // The groups listing once for all the users (each user is still read
      // again). With many groups, each user loads their own.
      const known =
        ids.length > 1 && !(await settings()).manyGroups
          ? new Map((await listGroups()).map(groupInfoOf))
          : undefined;
      const unapplied = new Set<string>();
      const result = await bulk(ids, async (id) => {
        if (!(await patchUser(id, undefined, roles, known))) unapplied.add(id);
      });
      return {
        ...result,
        succeeded: result.succeeded.filter((id) => !unapplied.has(id)),
        failed: [
          ...result.failed,
          ...[...unapplied].map((id): BulkFailure => ({
            id,
            details: '',
            kind: 'notApplied',
          })),
        ],
      };
    },

    async deleteUsers(ids, options = {}) {
      const { deleteLocalRoles = true, deleteMemberAreas = false } = options;
      // Plone keeps a deleted user's direct global roles and their group
      // memberships, and a user created later with the same id gets them back
      // (plone/plone.restapi#2108): take them off first. A user whose step
      // fails is not deleted. In three steps, so that no group gets two
      // changes at once: (1) roles, per user: `false` for every role, since
      // the patch is `effective - false + true` and would write the inherited
      // ones as direct; (2) groups, one PATCH per group for all the users
      // that are members of it; (3) the DELETEs.
      // The groups first: if they can't be read nothing has been changed yet,
      // and every user fails plainly. (On sites with many groups this reads
      // the whole listing, which could be narrowed to the users' own groups.)
      let allGroups: GroupResponse[] = [];
      if (ids.length > 0) {
        try {
          allGroups = await listGroupsComplete();
        } catch (error) {
          return {
            succeeded: [],
            failed: ids.map((id) => toBulkFailure(id, error)),
            skipped: [],
          };
        }
      }
      const failed = new Map<string, unknown>();
      const cleared = nothingCleared(ids);

      const roles = await settleAll(
        ids,
        async (id) => {
          const user = await request<UserResponse>(
            'get',
            withQuery(userPath(id), [['b_size', 1]]),
          );
          const patch = Object.fromEntries(
            user.roles
              .filter((role) => !isPseudoRole(role))
              .map((role) => [role, false]),
          );
          if (Object.keys(patch).length === 0) return;
          await request('patch', userPath(id), { data: { roles: patch } });
          (cleared.get(id) as { roles: boolean }).roles = true;
        },
        { concurrency: CONCURRENCY },
      );
      for (const { item, error } of roles.failed) failed.set(item, error);

      await leaveGroups(ids, allGroups, failed, cleared);

      const deletion = await settleAll(
        ids.filter((id) => !failed.has(id)),
        (id) =>
          request(
            'delete',
            withQuery(userPath(id), [
              ['delete_localroles', deleteLocalRoles ? 1 : 0],
              ['delete_memberareas', deleteMemberAreas ? 1 : 0],
            ]),
          ),
        { concurrency: CONCURRENCY },
      );
      for (const { item, error } of deletion.failed) failed.set(item, error);

      return deletionResult(ids, failed, cleared);
    },

    async searchGroups({ search, limit = DEFAULT_LIMIT }) {
      const { manyGroups } = await settings();
      // `?query=` matches ids only and ignores `limit`
      // (plone/plone.restapi#2103): with `many_groups` off, filter the whole
      // listing instead.
      const searchById = manyGroups && !!search;
      const groups = (
        await request<GroupResponse[]>(
          'get',
          searchById ? withQuery('/@groups', [['query', search]]) : '/@groups',
        )
      ).map(toGroupSummary);
      return toGroupPage(groups, search, limit, !searchById);
    },

    async getGroup(id, { membersLimit = MEMBERS_LIMIT } = {}) {
      const group = await request<GroupResponse>(
        'get',
        withQuery(groupPath(id), [['b_size', membersLimit]]),
      );
      const ids = group.members?.items ?? [];
      // The listing only has ids. One request each, for the members shown:
      // asking for the group's users (`groups-filter`) makes Plone go through
      // every user of the site and answer with all the ones in the group,
      // however large it is and however few are shown.
      const settled = await settleAll(
        ids,
        async (member): Promise<PrincipalRef> => {
          const found = await optional(
            request<UserResponse>(
              'get',
              withQuery(userPath(member), [['b_size', 1]]),
            ),
          );
          if (found) {
            return {
              id: member,
              title: found.fullname || member,
              type: 'user',
            };
          }
          const nested = await optional(
            request<GroupResponse>('get', groupPath(member)),
          );
          return nested
            ? { id: member, title: nested.title || member, type: 'group' }
            : // Neither: a deleted user or group that is still a member.
              { id: member, title: member, type: 'user' };
        },
        { concurrency: CONCURRENCY },
      );
      if (settled.failed.length > 0) throw settled.failed[0].error;
      const byId = new Map(
        settled.succeeded.map(({ item, value }) => [item, value]),
      );
      const members = ids.map((id) => byId.get(id) as PrincipalRef);
      const total = group.members?.items_total ?? ids.length;
      const details: GroupDetails = {
        ...toGroupSummary(group),
        memberCount: total,
        members,
        mayHaveMoreMembers: ids.length < total,
      };
      return details;
    },

    listGroupGraph,

    async createGroup(group) {
      return toGroupSummary(
        await request<GroupResponse>('post', '/@groups', {
          data: {
            groupname: group.id,
            title: group.title,
            description: group.description,
            email: group.email,
            roles: group.roles.filter((role) => !isPseudoRole(role)),
          },
        }),
      );
    },

    async updateGroup(id, changes): Promise<UpdateGroupResult> {
      let rolesToSave: string[] | undefined;
      let removedOwnRoles: string[] = [];
      if (changes.roles) {
        const index = buildGroupIndex(await listGroupGraph());
        rolesToSave = groupRolesToSave(id, changes.roles, index);
        removedOwnRoles = index[id].ownRoles.filter(
          (role) => !rolesToSave?.includes(role),
        );
      }
      const body = {
        ...(changes.title !== undefined ? { title: changes.title } : {}),
        ...(changes.description !== undefined
          ? { description: changes.description }
          : {}),
        ...(changes.email !== undefined ? { email: changes.email } : {}),
        ...(rolesToSave ? { roles: rolesToSave } : {}),
      };
      if (Object.keys(body).length > 0) {
        await request('patch', groupPath(id), { data: body });
      }
      // plone.restapi ignores an empty email and still answers 204
      // (plone/plone.restapi#2105): read the group again to see what stuck.
      const group = toGroupSummary(
        await request<GroupResponse>('get', groupPath(id)),
      );
      const notSaved = groupNotSaved(
        changes,
        group,
        rolesToSave && { rolesToSave, removedOwnRoles },
      );
      return { group, notSaved };
    },

    async deleteGroups(ids) {
      if (ids.length === 0) return { succeeded: [], failed: [], skipped: [] };
      // Plone keeps a deleted group's id in the groups it was a member of, and
      // a group created later with the same id gets their roles: take it out
      // of them first. A group whose step fails is not deleted.
      let allGroups: GroupResponse[];
      try {
        allGroups = await listGroupsComplete();
      } catch (error) {
        return {
          succeeded: [],
          failed: ids.map((id) => toBulkFailure(id, error)),
          skipped: [],
        };
      }
      const failed = new Map<string, unknown>();
      const cleared = nothingCleared(ids);
      await leaveGroups(ids, allGroups, failed, cleared);
      const deletion = await settleAll(
        ids.filter((id) => !failed.has(id)),
        (id) => request('delete', groupPath(id)),
        { concurrency: CONCURRENCY },
      );
      for (const { item, error } of deletion.failed) failed.set(item, error);
      return deletionResult(ids, failed, cleared);
    },

    async changeMembers(groupId, changes) {
      if (Object.keys(changes).length === 0) return;
      await patchMembers(groupId, changes);
    },
  };

  if (capabilities.passwordReset) {
    const reset = (id: string) =>
      request('post', `${userPath(id)}/reset-password`, { data: {} });
    driver.resetPassword = async (id) => {
      await reset(id);
    };
    driver.resetPasswords = (ids) => bulk(ids, reset);
  }
  if (capabilities.csvExport) driver.exportUsersCsv = exportUsersCsv;
  if (capabilities.csvImport) driver.importUsersCsv = importUsersCsv;

  return driver;
}
