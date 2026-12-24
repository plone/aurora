import { describe, expect, it } from 'vitest';
import { csvBlob, readCsvFile } from '../csv';
import type { RestApiRequest } from '../../shared/restapi/request';
import { createUsersGroupsRestApiDriver } from './createRestApiDriver';
import type { GroupResponse, UserResponse } from './usersGroupsService';

const BACKEND = { directRoles: false };
const SETTINGS = {
  'get /@controlpanels/usergroup': { data: { many_groups: false } },
  'get /@controlpanels/security': { data: {} },
};
const MANY_GROUPS = {
  ...SETTINGS,
  'get /@controlpanels/usergroup': { data: { many_groups: true } },
};

type Handler = unknown | ((data: unknown) => unknown);

/** A request that answers from `routes`, by method and path with its query, and records every call. */
function fakeRequest(routes: Record<string, Handler>) {
  const calls: Array<{ key: string; data?: unknown }> = [];
  const stats = { inFlight: 0, maxInFlight: 0 };
  const request = (async (
    method: string,
    path: string,
    options?: { data?: unknown },
  ) => {
    const key = `${method} ${path}`;
    calls.push({ key, data: options?.data });
    stats.inFlight++;
    stats.maxInFlight = Math.max(stats.maxInFlight, stats.inFlight);
    await new Promise((resolve) => setTimeout(resolve, 0));
    stats.inFlight--;
    if (!(key in routes)) {
      throw { status: 404, data: { message: `No ${key}` } };
    }
    const answer = routes[key];
    const value = typeof answer === 'function' ? answer(options?.data) : answer;
    if (value instanceof Error) throw value;
    return value;
  }) as unknown as RestApiRequest;
  return {
    request,
    calls,
    stats,
    keys: () => calls.map((call) => call.key),
    dataOf: (key: string) =>
      calls.filter((call) => call.key === key).map((call) => call.data),
  };
}

const refused = (status: number, message: string) =>
  Object.assign(new Error(message), { status, data: { message } });

const user = (
  id: string,
  roles: string[],
  groups: string[] = [],
  extra: Partial<UserResponse> = {},
): UserResponse => ({
  '@id': `/@users/${id}`,
  id,
  username: id,
  roles,
  fullname: id.toUpperCase(),
  email: `${id}@example.com`,
  groups: {
    items_total: groups.length + 1,
    items: ['AuthenticatedUsers', ...groups].map((g) => ({ id: g, title: g })),
  },
  ...extra,
});

const group = (
  id: string,
  roles: string[],
  members: string[] = [],
  extra: Partial<GroupResponse> = {},
): GroupResponse => ({
  '@id': `/@groups/${id}`,
  id,
  groupname: id,
  title: `Title of ${id}`,
  description: '',
  email: '',
  roles: [...roles, 'Authenticated'],
  members: { items_total: members.length, items: members },
  ...extra,
});

const editors = group('Editors', ['Editor'], ['anna']);
const press = group('Press', ['Editor', 'Contributor'], ['bob']);

describe('createUsersGroupsRestApiDriver: reading', () => {
  it('reads both settings controlpanels before either answers', async () => {
    const fake = fakeRequest(SETTINGS);
    const driver = createUsersGroupsRestApiDriver(fake.request, BACKEND);
    const promise = driver.getSettings();
    // Both requests were sent in the same turn.
    expect(fake.keys()).toEqual([
      'get /@controlpanels/usergroup',
      'get /@controlpanels/security',
    ]);
    expect(await promise).toMatchObject({ manyGroups: false });
  });

  it('keeps the settings of the latest call, and drops a failed one', async () => {
    let attempt = 0;
    const fake = fakeRequest({
      ...SETTINGS,
      'get /@users?limit=26&b_size=500': { items: [], items_total: 0 },
      'get /@controlpanels/usergroup': () => {
        attempt++;
        if (attempt === 1) throw refused(500, 'boom');
        return { data: { many_groups: attempt === 3 } };
      },
    });
    const driver = createUsersGroupsRestApiDriver(fake.request, BACKEND);
    await expect(driver.searchUsers({})).rejects.toMatchObject({ status: 500 });
    await driver.searchUsers({});
    expect(attempt).toBe(2);
    expect(await driver.getSettings()).toMatchObject({ manyGroups: true });
  });

  it('searches users with the encoded query, one more than the limit', async () => {
    const fake = fakeRequest({
      ...SETTINGS,
      'get /@users?search=ed&groups-filter%3Alist=Editors&groups-filter%3Alist=Reviewers&limit=3&b_size=500':
        {
          items: [
            user('a', ['Editor'], ['Editors']),
            user('b', []),
            user('c', []),
          ],
          items_total: 3,
        },
      'get /@groups': [editors],
    });
    const driver = createUsersGroupsRestApiDriver(fake.request, BACKEND);
    const page = await driver.searchUsers({
      search: 'ed',
      groups: ['Editors', 'Reviewers'],
      limit: 2,
    });
    expect(page.items.map((u) => u.id)).toEqual(['a', 'b']);
    expect(page.mayHaveMore).toBe(true);
    expect(page.items[0].groups).toEqual([
      { id: 'Editors', title: 'Title of Editors' },
    ]);
    expect(fake.keys().filter((k) => k === 'get /@groups')).toHaveLength(1);
  });

  it('leaves out an empty search, and asks for 25 by default', async () => {
    const fake = fakeRequest({
      ...SETTINGS,
      'get /@users?limit=26&b_size=500': { items: [], items_total: 0 },
    });
    const driver = createUsersGroupsRestApiDriver(fake.request, BACKEND);
    expect(await driver.searchUsers({ search: '' })).toEqual({
      items: [],
      mayHaveMore: false,
    });
    expect(fake.keys()).not.toContain('get /@groups');
  });

  it('with many groups loads no group for the list: ids as titles, roles not split', async () => {
    const fake = fakeRequest({
      ...MANY_GROUPS,
      'get /@users?limit=26&b_size=500': {
        items: [user('a', ['Editor'], ['Editors'])],
        items_total: 1,
      },
    });
    const driver = createUsersGroupsRestApiDriver(fake.request, BACKEND);
    const [anna] = (await driver.searchUsers({})).items;
    expect(anna.rolesResolved).toBe(false);
    expect(anna.groups).toEqual([{ id: 'Editors', title: 'Editors' }]);
    expect(fake.keys().some((k) => k.startsWith('get /@groups'))).toBe(false);
  });

  it('reads a user again when their groups were cut, then the groups', async () => {
    const cut = user('anna', ['Editor'], ['Editors']);
    cut.groups = {
      items_total: 3,
      items: [{ id: 'AuthenticatedUsers', title: '' }],
    };
    const fake = fakeRequest({
      ...SETTINGS,
      'get /@users/anna?b_size=500': cut,
      'get /@users/anna?b_size=3': user(
        'anna',
        ['Editor'],
        ['Editors', 'Press'],
      ),
      'get /@groups': [editors, press],
    });
    const driver = createUsersGroupsRestApiDriver(fake.request, BACKEND);
    const anna = await driver.getUser('anna');
    expect(anna.groups.map((g) => g.id)).toEqual(['Editors', 'Press']);
    expect(anna.rolesResolved).toBe(true);
  });

  it("with many groups, getUser loads only that user's groups; a missing one is ignored, another failure rejects", async () => {
    const routes = {
      ...MANY_GROUPS,
      'get /@users/anna?b_size=500': user(
        'anna',
        ['Editor'],
        ['Editors', 'Gone'],
      ),
      'get /@groups/Editors': editors,
    };
    const fake = fakeRequest(routes);
    const driver = createUsersGroupsRestApiDriver(fake.request, BACKEND);
    const anna = await driver.getUser('anna');
    expect(anna.groups.map((g) => g.title)).toEqual([
      'Title of Editors',
      'Gone',
    ]);
    expect(fake.keys()).not.toContain('get /@groups');

    const broken = fakeRequest({
      ...routes,
      'get /@groups/Gone': refused(500, 'boom'),
    });
    await expect(
      createUsersGroupsRestApiDriver(broken.request, BACKEND).getUser('anna'),
    ).rejects.toMatchObject({ status: 500 });
  });

  it("carries plone.restapi's message and status, without the query string", async () => {
    const fake = fakeRequest({
      ...SETTINGS,
      'get /@users/nobody?b_size=500': Object.assign(new Error('x'), {
        status: 404,
        data: {
          message: 'Resource not found: http://x/@users/nobody?search=a%40b.it',
        },
      }),
    });
    const driver = createUsersGroupsRestApiDriver(fake.request, BACKEND);
    await expect(driver.getUser('nobody')).rejects.toMatchObject({
      status: 404,
      message: 'Resource not found: http://x/@users/nobody',
    });
    // A body without message: the fallback has no query either.
    const nothing = fakeRequest({});
    await expect(
      createUsersGroupsRestApiDriver(nothing.request, BACKEND).searchUsers({
        search: 'secret@example.com',
      }),
    ).rejects.toThrow(/^(?!.*secret)/);
  });

  it('searches groups by title on the whole listing, and slices to the limit', async () => {
    const fake = fakeRequest({
      ...SETTINGS,
      'get /@groups': [
        group('AuthenticatedUsers', []),
        group('b', [], [], { title: 'Zebra press' }),
        group('a', [], [], { title: 'Press office' }),
        group('c', [], [], { title: 'Other' }),
      ],
    });
    const driver = createUsersGroupsRestApiDriver(fake.request, BACKEND);
    expect(
      await driver.searchGroups({ search: 'PRESS', limit: 1 }),
    ).toMatchObject({
      items: [{ id: 'a' }],
      mayHaveMore: true,
    });
    const all = await driver.searchGroups({});
    expect(all.items.map((g) => g.id)).toEqual([
      'AuthenticatedUsers',
      'c',
      'a',
      'b',
    ]);
  });

  it('with many groups, searches groups by id with ?query= and still respects the limit', async () => {
    const fake = fakeRequest({
      ...MANY_GROUPS,
      'get /@groups?query=ed': [
        group('ed1', []),
        group('ed2', []),
        group('ed3', []),
      ],
    });
    const driver = createUsersGroupsRestApiDriver(fake.request, BACKEND);
    const page = await driver.searchGroups({ search: 'ed', limit: 2 });
    expect(page.items).toHaveLength(2);
    expect(page.mayHaveMore).toBe(true);
  });

  it('reads a group with typed members and says when there are more', async () => {
    const fake = fakeRequest({
      ...SETTINGS,
      'get /@groups/Editors?b_size=2': {
        ...group('Editors', ['Editor'], ['anna', 'Press']),
        members: { items_total: 5, items: ['anna', 'Press'] },
      },
      'get /@users/anna?b_size=1': user('anna', [], [], {
        fullname: 'Anna Rossi',
      }),
      'get /@groups/Press': press,
    });
    const details = await createUsersGroupsRestApiDriver(
      fake.request,
      BACKEND,
    ).getGroup('Editors', { membersLimit: 2 });
    expect(details.members).toEqual([
      { id: 'anna', title: 'Anna Rossi', type: 'user' },
      { id: 'Press', title: 'Title of Press', type: 'group' },
    ]);
    expect(details.mayHaveMoreMembers).toBe(true);
    expect(details.memberCount).toBe(5);
    // Never the users of the group: Plone would go through the whole site.
    expect(fake.keys().some((key) => key.includes('groups-filter'))).toBe(
      false,
    );
  });

  it('keeps a member that no longer exists, but fails when one could not be read', async () => {
    const routes = {
      ...SETTINGS,
      'get /@groups/Editors?b_size=100': group('Editors', [], ['gone', 'anna']),
      'get /@users/anna?b_size=1': user('anna', []),
    };
    const read = (extra: Record<string, unknown> = {}) =>
      createUsersGroupsRestApiDriver(
        fakeRequest({ ...routes, ...extra }).request,
        BACKEND,
      ).getGroup('Editors');
    expect((await read()).members).toEqual([
      { id: 'gone', title: 'gone', type: 'user' },
      { id: 'anna', title: 'ANNA', type: 'user' },
    ]);
    await expect(
      read({ 'get /@users/anna?b_size=1': refused(500, 'boom') }),
    ).rejects.toMatchObject({ status: 500 });
  });

  it('leaves a group deleted since the listing out of the graph', async () => {
    const cut = group('Big', [], ['u1']);
    cut.members = { items_total: 30, items: ['u1'] };
    const fake = fakeRequest({
      'get /@groups': [cut, group('Small', [])],
    });
    const nodes = await createUsersGroupsRestApiDriver(
      fake.request,
      BACKEND,
    ).listGroupGraph();
    expect(nodes.map((node) => node.id)).toEqual(['Small']);
  });

  it('builds the group graph, completing groups cut at 25, and never sends a parameter to the listing', async () => {
    const cut = group('Big', ['Editor'], ['u1']);
    cut.members = { items_total: 30, items: ['u1'] };
    const fake = fakeRequest({
      'get /@groups': [cut, group('Small', [], [])],
      'get /@groups/Big?b_size=30': {
        ...cut,
        members: { items_total: 30, items: ['u1', 'Small'] },
      },
    });
    const nodes = await createUsersGroupsRestApiDriver(
      fake.request,
      BACKEND,
    ).listGroupGraph();
    expect(nodes.find((n) => n.id === 'Big')?.memberGroups).toEqual(['Small']);
    expect(fake.keys()).toEqual(['get /@groups', 'get /@groups/Big?b_size=30']);
  });
});

describe('createUsersGroupsRestApiDriver: creating users', () => {
  const routes = (post: unknown = { id: 'new' }) => ({
    ...SETTINGS,
    'post /@users': post,
    'get /@users/new?b_size=500': user('new', ['Member'], ['Editors']),
    'get /@groups': [editors],
  });

  it('never sends groups, adds each group with one PATCH, then reads the user', async () => {
    const fake = fakeRequest({
      ...routes(),
      'patch /@groups/Editors': null,
      'patch /@groups/Ghost': null,
    });
    const driver = createUsersGroupsRestApiDriver(fake.request, BACKEND);
    const result = await driver.createUser({
      username: 'new',
      email: 'new@example.com',
      sendPasswordReset: true,
      roles: [],
      groups: ['Editors', 'Ghost'],
    });
    expect(fake.dataOf('post /@users')[0]).toEqual({
      username: 'new',
      email: 'new@example.com',
      sendPasswordReset: true,
    });
    expect(fake.dataOf('patch /@groups/Editors')).toEqual([
      { users: { new: true } },
    ]);
    // Ghost answered 204 but Plone ignored it: it's not among the user's groups.
    expect(result.memberships).toEqual({
      succeeded: ['Editors'],
      failed: [
        { id: 'Ghost', status: undefined, details: '', kind: 'notApplied' },
      ],
      skipped: [],
    });
    const keys = fake.keys();
    expect(keys.indexOf('get /@users/new?b_size=500')).toBeGreaterThan(
      keys.indexOf('patch /@groups/Ghost'),
    );
    expect(result.user.id).toBe('new');
  });

  it('uses the id Plone answers with', async () => {
    const fake = fakeRequest({
      ...routes({ id: 'generated' }),
      'get /@users/generated?b_size=500': user('generated', ['Member']),
    });
    const driver = createUsersGroupsRestApiDriver(fake.request, BACKEND);
    expect(
      (
        await driver.createUser({
          email: 'a@b.it',
          sendPasswordReset: false,
          password: 'secret',
          roles: ['Editor'],
          groups: [],
        })
      ).user.id,
    ).toBe('generated');
    expect(fake.dataOf('post /@users')[0]).toEqual({
      email: 'a@b.it',
      password: 'secret',
      roles: ['Editor'],
    });
  });

  it("reports a refused group as failed, with its status and Plone's text", async () => {
    const fake = fakeRequest({
      ...routes(),
      'patch /@groups/Administrators': refused(
        400,
        "You don't have permission to assign a 'Manager' role to a group.",
      ),
      'patch /@groups/Nope': refused(
        400,
        'Trying to update a non-existing group.',
      ),
    });
    const result = await createUsersGroupsRestApiDriver(
      fake.request,
      BACKEND,
    ).createUser({
      email: 'a@b.it',
      sendPasswordReset: true,
      roles: [],
      groups: ['Administrators', 'Nope'],
    });
    expect(result.memberships.failed).toEqual([
      {
        id: 'Administrators',
        status: 400,
        details:
          "You don't have permission to assign a 'Manager' role to a group.",
      },
      {
        id: 'Nope',
        status: 400,
        details: 'Trying to update a non-existing group.',
      },
    ]);
  });

  it('reports the user as created, with a warning, when reading them again fails', async () => {
    const fake = fakeRequest({
      ...SETTINGS,
      'post /@users': { id: 'new' },
      'get /@users/new?b_size=500': refused(500, 'Boom'),
      'patch /@groups/Editors': null,
    });
    const result = await createUsersGroupsRestApiDriver(
      fake.request,
      BACKEND,
    ).createUser({
      username: 'new',
      email: 'new@example.com',
      sendPasswordReset: true,
      roles: ['Editor'],
      groups: ['Editors'],
    });
    expect(result.warning).toEqual({
      kind: 'notReread',
      status: 500,
      details: 'Boom',
    });
    expect(result.user).toMatchObject({
      id: 'new',
      email: 'new@example.com',
      rolesResolved: false,
      groups: [{ id: 'Editors', title: 'Editors' }],
    });
    expect(result.memberships.succeeded).toEqual(['Editors']);
  });

  it('keeps reserved keys out of the properties', async () => {
    const fake = fakeRequest({
      ...routes(),
      'get /@groups': [],
    });
    await createUsersGroupsRestApiDriver(fake.request, BACKEND).createUser({
      email: 'a@b.it',
      sendPasswordReset: true,
      roles: [],
      groups: [],
      properties: { groups: ['Editors'], roles: ['Manager'], location: 'Roma' },
    });
    expect(fake.dataOf('post /@users')[0]).toEqual({
      email: 'a@b.it',
      sendPasswordReset: true,
      location: 'Roma',
    });
  });

  it('rejects when the POST fails, and touches no group', async () => {
    const fake = fakeRequest({
      ...routes(refused(400, 'The username is already in use.')),
    });
    await expect(
      createUsersGroupsRestApiDriver(fake.request, BACKEND).createUser({
        email: 'a@b.it',
        sendPasswordReset: true,
        roles: [],
        groups: ['Editors'],
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(fake.keys().some((k) => k.startsWith('patch'))).toBe(false);
  });
});

describe('createUsersGroupsRestApiDriver: changing roles', () => {
  const annaRoutes = {
    ...SETTINGS,
    'get /@users/anna?b_size=500': user(
      'anna',
      ['Contributor', 'Editor'],
      ['Editors'],
    ),
    'get /@groups': [editors],
    'patch /@users/anna': null,
  };

  it('patches with the properties and the safe role patch, after reading the user', async () => {
    const fake = fakeRequest(annaRoutes);
    await createUsersGroupsRestApiDriver(fake.request, BACKEND).updateUser(
      'anna',
      {
        properties: { fullname: 'Anna R.' },
        roles: { Reviewer: true },
      },
    );
    expect(fake.dataOf('patch /@users/anna')).toEqual([
      { fullname: 'Anna R.', roles: { Reviewer: true, Editor: false } },
    ]);
    expect(fake.keys().indexOf('get /@users/anna?b_size=500')).toBeLessThan(
      fake.keys().indexOf('patch /@users/anna'),
    );
  });

  it('sends no roles when nothing changes, and no request for an empty change', async () => {
    const fake = fakeRequest(annaRoutes);
    const driver = createUsersGroupsRestApiDriver(fake.request, BACKEND);
    await driver.updateUser('anna', {
      properties: { email: 'a@b.it' },
      roles: { Editor: false },
    });
    expect(fake.dataOf('patch /@users/anna')).toEqual([{ email: 'a@b.it' }]);
    const quiet = fakeRequest({});
    await createUsersGroupsRestApiDriver(quiet.request, BACKEND).updateUser(
      'anna',
      {},
    );
    expect(quiet.calls).toEqual([]);
  });

  it("reports a role it can't take away because a group gives it", async () => {
    const fake = fakeRequest({ ...annaRoutes, ...SETTINGS });
    const result = await createUsersGroupsRestApiDriver(
      fake.request,
      BACKEND,
    ).setUsersRoles(['anna'], { Editor: false });
    expect(result.succeeded).toEqual([]);
    expect(result.failed).toEqual([
      { id: 'anna', details: '', kind: 'notApplied' },
    ]);
  });

  it('changes the roles of many users, four at a time, reporting each failure', async () => {
    const ids = ['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7'];
    const rows: Record<string, Handler> = { ...SETTINGS, 'get /@groups': [] };
    for (const id of ids) {
      rows[`get /@users/${id}?b_size=500`] = user(id, ['Member']);
      rows[`patch /@users/${id}`] = null;
    }
    rows['patch /@users/u2'] = refused(403, "You can't update this user");
    rows['patch /@users/u3'] = refused(500, 'Boom');
    // Reader is already set for u4: an empty patch is a success without PATCH.
    rows['get /@users/u4?b_size=500'] = user('u4', ['Member', 'Reader']);
    const fake = fakeRequest(rows);
    const result = await createUsersGroupsRestApiDriver(
      fake.request,
      BACKEND,
    ).setUsersRoles(ids, { Reader: true });
    expect(result.succeeded).toEqual(['u1', 'u4', 'u5', 'u6', 'u7']);
    expect(result.failed).toEqual([
      { id: 'u2', status: 403, details: "You can't update this user" },
      { id: 'u3', status: 500, details: 'Boom' },
    ]);
    expect(fake.keys()).not.toContain('patch /@users/u4');
    expect(fake.stats.maxInFlight).toBeLessThanOrEqual(4);
    // The groups listing is read once for all the users.
    expect(fake.keys().filter((key) => key === 'get /@groups')).toHaveLength(1);
  });
});

describe('createUsersGroupsRestApiDriver: deleting and resetting', () => {
  const del = (id: string) =>
    `delete /@users/${id}?delete_localroles=1&delete_memberareas=0`;
  const read = (id: string, roles: string[]) => ({
    [`get /@users/${id}?b_size=1`]: user(id, roles),
  });
  const listing = (...groups: GroupResponse[]) => ({ 'get /@groups': groups });
  const patchesOf = (keys: string[], group: string) =>
    keys.filter((key) => key === `patch /@groups/${group}`);

  it('always sends both delete parameters, local roles on and member areas off by default', async () => {
    const fake = fakeRequest({
      ...read('a', []),
      ...read('b', []),
      ...read('m', []),
      ...listing(),
      'delete /@users/a?delete_localroles=1&delete_memberareas=0': null,
      'delete /@users/b?delete_localroles=0&delete_memberareas=1': null,
      'delete /@users/m?delete_localroles=1&delete_memberareas=0': refused(
        400,
        "You don't have permission to delete this user.",
      ),
    });
    const driver = createUsersGroupsRestApiDriver(fake.request, BACKEND);
    expect((await driver.deleteUsers(['a'])).succeeded).toEqual(['a']);
    expect(
      (
        await driver.deleteUsers(['b'], {
          deleteLocalRoles: false,
          deleteMemberAreas: true,
        })
      ).succeeded,
    ).toEqual(['b']);
    expect((await driver.deleteUsers(['m'])).failed).toEqual([
      {
        id: 'm',
        status: 400,
        details: "You don't have permission to delete this user.",
      },
    ]);
  });

  it('takes every role off each user, and removes them from their groups with one PATCH per group, before deleting (plone/plone.restapi#2108)', async () => {
    const fake = fakeRequest({
      ...read('anna', ['Contributor', 'Editor']),
      ...read('bob', ['Editor']),
      ...listing(
        group('Editors', ['Editor'], ['anna', 'bob', 'Press']),
        group('Press', ['Editor'], ['anna']),
        group('Other', [], ['carla']),
        group('AuthenticatedUsers', []),
      ),
      'patch /@users/anna': null,
      'patch /@users/bob': null,
      'patch /@groups/Editors': null,
      'patch /@groups/Press': null,
      [del('anna')]: null,
      [del('bob')]: null,
    });
    const driver = createUsersGroupsRestApiDriver(fake.request, BACKEND);
    expect((await driver.deleteUsers(['anna', 'bob'])).succeeded).toEqual([
      'anna',
      'bob',
    ]);
    expect(fake.dataOf('patch /@users/anna')).toEqual([
      { roles: { Contributor: false, Editor: false } },
    ]);
    // One PATCH per group, for every user being deleted from it.
    expect(fake.dataOf('patch /@groups/Editors')).toEqual([
      { users: { anna: false, bob: false } },
    ]);
    expect(fake.dataOf('patch /@groups/Press')).toEqual([
      { users: { anna: false } },
    ]);
    const keys = fake.keys();
    expect(keys).not.toContain('patch /@groups/Other');
    expect(keys).not.toContain('patch /@groups/AuthenticatedUsers');
    // The DELETEs come after every roles and groups change.
    const lastPatch = Math.max(
      ...keys.map((key, i) => (key.startsWith('patch') ? i : -1)),
    );
    expect(keys.indexOf(del('anna'))).toBeGreaterThan(lastPatch);
    expect(keys.indexOf(del('bob'))).toBeGreaterThan(lastPatch);
  });

  it('reads a group cut at 25 members completely, to know who is in it', async () => {
    const cut = group('Big', [], ['u1']);
    cut.members = { items_total: 30, items: ['u1'] };
    const fake = fakeRequest({
      ...read('anna', []),
      ...listing(cut),
      'get /@groups/Big?b_size=30': {
        ...cut,
        members: { items_total: 30, items: ['u1', 'anna'] },
      },
      'patch /@groups/Big': null,
      [del('anna')]: null,
    });
    await createUsersGroupsRestApiDriver(fake.request, BACKEND).deleteUsers([
      'anna',
    ]);
    expect(fake.dataOf('patch /@groups/Big')).toEqual([
      { users: { anna: false } },
    ]);
  });

  it('does not delete a user whose roles could not be cleared, and reports them as failed', async () => {
    const fake = fakeRequest({
      ...read('m', ['Manager']),
      ...read('anna', []),
      ...listing(group('Editors', [], ['m', 'anna'])),
      'patch /@users/m': refused(403, "You can't update this user"),
      'patch /@groups/Editors': null,
      [del('m')]: null,
      [del('anna')]: null,
    });
    const result = await createUsersGroupsRestApiDriver(
      fake.request,
      BACKEND,
    ).deleteUsers(['m', 'anna']);
    expect(result.failed).toEqual([
      { id: 'm', status: 403, details: "You can't update this user" },
    ]);
    expect(result.succeeded).toEqual(['anna']);
    // The failed user is left in their groups, untouched.
    expect(fake.dataOf('patch /@groups/Editors')).toEqual([
      { users: { anna: false } },
    ]);
    expect(fake.keys()).not.toContain(del('m'));
  });

  it('fails every user of a group that could not be changed, saying what was already cleared, and deletes the others', async () => {
    const fake = fakeRequest({
      ...read('anna', ['Editor']),
      ...read('bob', []),
      ...read('carla', []),
      ...listing(
        group('Editors', [], ['anna', 'bob']),
        group('Press', [], ['anna']),
        group('Other', [], ['carla']),
      ),
      'patch /@users/anna': null,
      'patch /@groups/Editors': refused(500, 'Boom'),
      'patch /@groups/Press': null,
      'patch /@groups/Other': null,
      [del('anna')]: null,
      [del('bob')]: null,
      [del('carla')]: null,
    });
    const result = await createUsersGroupsRestApiDriver(
      fake.request,
      BACKEND,
    ).deleteUsers(['anna', 'bob', 'carla']);
    expect(result.succeeded).toEqual(['carla']);
    expect(result.failed).toEqual([
      {
        id: 'anna',
        status: 500,
        details: 'Boom',
        kind: 'partiallyCleared',
        cleared: { roles: true, groups: ['Press'] },
      },
      // Nothing was cleared for Bob: a plain failure.
      { id: 'bob', status: 500, details: 'Boom' },
    ]);
    expect(fake.keys()).not.toContain(del('anna'));
    expect(fake.keys()).not.toContain(del('bob'));
  });

  it('never sends two changes to the same group, whatever the number of users', async () => {
    const ids = Array.from({ length: 9 }, (_, i) => `u${i}`);
    const routes: Record<string, Handler> = {
      ...listing(group('Interns', [], ids)),
      'patch /@groups/Interns': null,
    };
    for (const id of ids) {
      Object.assign(routes, read(id, []), { [del(id)]: null });
    }
    const fake = fakeRequest(routes);
    const result = await createUsersGroupsRestApiDriver(
      fake.request,
      BACKEND,
    ).deleteUsers(ids);
    expect(result.succeeded).toEqual(ids);
    expect(patchesOf(fake.keys(), 'Interns')).toHaveLength(1);
    expect(fake.dataOf('patch /@groups/Interns')[0]).toEqual({
      users: Object.fromEntries(ids.map((id) => [id, false])),
    });
  });

  it('counts a group deleted meanwhile (404) as done, and does not list it as cleared', async () => {
    const fake = fakeRequest({
      ...read('anna', []),
      ...listing(group('Gone', [], ['anna']), group('Editors', [], ['anna'])),
      'patch /@groups/Gone': refused(404, 'No such group'),
      'patch /@groups/Editors': null,
      [del('anna')]: null,
    });
    const driver = createUsersGroupsRestApiDriver(fake.request, BACKEND);
    expect((await driver.deleteUsers(['anna'])).succeeded).toEqual(['anna']);
    // And when the DELETE then fails, only the group really changed is named.
    const failing = fakeRequest({
      ...read('anna', []),
      ...listing(group('Gone', [], ['anna']), group('Editors', [], ['anna'])),
      'patch /@groups/Gone': refused(404, 'No such group'),
      'patch /@groups/Editors': null,
      [del('anna')]: refused(504, 'Gateway timeout'),
    });
    expect(
      (
        await createUsersGroupsRestApiDriver(
          failing.request,
          BACKEND,
        ).deleteUsers(['anna'])
      ).failed,
    ).toEqual([
      {
        id: 'anna',
        status: 504,
        details: 'Gateway timeout',
        kind: 'partiallyCleared',
        cleared: { roles: false, groups: ['Editors'] },
      },
    ]);
  });

  it('changes nothing, and fails every user plainly, when the groups cannot be read', async () => {
    const fake = fakeRequest({
      ...read('anna', ['Editor']),
      ...read('bob', []),
      'get /@groups': refused(500, 'Boom'),
    });
    const result = await createUsersGroupsRestApiDriver(
      fake.request,
      BACKEND,
    ).deleteUsers(['anna', 'bob']);
    expect(result).toEqual({
      succeeded: [],
      failed: [
        { id: 'anna', status: 500, details: 'Boom' },
        { id: 'bob', status: 500, details: 'Boom' },
      ],
      skipped: [],
    });
    expect(fake.keys()).toEqual(['get /@groups']);
  });

  it('says what was cleared when the DELETE itself fails', async () => {
    const fake = fakeRequest({
      ...read('anna', ['Editor']),
      ...listing(group('Editors', [], ['anna'])),
      'patch /@users/anna': null,
      'patch /@groups/Editors': null,
      [del('anna')]: refused(504, 'Gateway timeout'),
    });
    const result = await createUsersGroupsRestApiDriver(
      fake.request,
      BACKEND,
    ).deleteUsers(['anna']);
    expect(result.failed).toEqual([
      {
        id: 'anna',
        status: 504,
        details: 'Gateway timeout',
        kind: 'partiallyCleared',
        cleared: { roles: true, groups: ['Editors'] },
      },
    ]);
  });

  it('deletes a user without roles or groups with no PATCH', async () => {
    const fake = fakeRequest({
      ...read('x', []),
      ...listing(group('Editors', [], ['anna'])),
      [del('x')]: null,
    });
    await createUsersGroupsRestApiDriver(fake.request, BACKEND).deleteUsers([
      'x',
    ]);
    expect(fake.keys().some((key) => key.startsWith('patch'))).toBe(false);
  });

  it('deletes groups, and resets passwords with an empty body', async () => {
    const fake = fakeRequest({
      'get /@groups': [editors],
      'delete /@groups/Editors': null,
      'delete /@groups/Administrators': refused(400, 'No'),
      'post /@users/anna/reset-password': null,
    });
    const driver = createUsersGroupsRestApiDriver(fake.request, BACKEND);
    expect(
      await driver.deleteGroups(['Editors', 'Administrators']),
    ).toMatchObject({
      succeeded: ['Editors'],
      failed: [{ id: 'Administrators', status: 400 }],
    });
    await driver.resetPassword?.('anna');
    expect(await driver.resetPasswords?.(['anna', 'ghost'])).toMatchObject({
      succeeded: ['anna'],
      failed: [{ id: 'ghost', status: 404 }],
    });
    expect(fake.dataOf('post /@users/anna/reset-password')[0]).toEqual({});
  });

  it('takes groups out of their parent groups before deleting them, one change per parent', async () => {
    const fake = fakeRequest({
      'get /@groups': [
        group('Parent', ['Editor'], ['a', 'b', 'anna']),
        group('Other', [], ['anna']),
        group('a', ['Editor']),
        group('b', ['Editor']),
      ],
      'patch /@groups/Parent': null,
      'delete /@groups/a': null,
      'delete /@groups/b': null,
    });
    expect(
      await createUsersGroupsRestApiDriver(fake.request, BACKEND).deleteGroups([
        'a',
        'b',
      ]),
    ).toEqual({ succeeded: ['a', 'b'], failed: [], skipped: [] });
    expect(fake.keys()).toEqual([
      'get /@groups',
      'patch /@groups/Parent',
      'delete /@groups/a',
      'delete /@groups/b',
    ]);
    expect(fake.dataOf('patch /@groups/Parent')).toEqual([
      { users: { a: false, b: false } },
    ]);
  });

  it('does not delete a group it could not take out of its parent, and says what was done when the DELETE fails', async () => {
    const fake = fakeRequest({
      'get /@groups': [
        group('Managers', ['Manager'], ['a']),
        group('Parent', [], ['b']),
        group('a', []),
        group('b', []),
      ],
      'patch /@groups/Managers': refused(400, 'No'),
      'patch /@groups/Parent': null,
      'delete /@groups/b': refused(504, 'Slow'),
    });
    const { succeeded, failed } = await createUsersGroupsRestApiDriver(
      fake.request,
      BACKEND,
    ).deleteGroups(['a', 'b']);
    expect(succeeded).toEqual([]);
    expect(failed).toEqual([
      { id: 'a', status: 400, details: 'No' },
      {
        id: 'b',
        status: 504,
        details: 'Slow',
        kind: 'partiallyCleared',
        cleared: { roles: false, groups: ['Parent'] },
      },
    ]);
    expect(fake.keys()).not.toContain('delete /@groups/a');
  });

  it('deletes no group when the groups cannot be read', async () => {
    const fake = fakeRequest({ 'get /@groups': refused(500, 'boom') });
    expect(
      await createUsersGroupsRestApiDriver(fake.request, BACKEND).deleteGroups([
        'a',
      ]),
    ).toMatchObject({ succeeded: [], failed: [{ id: 'a', status: 500 }] });
    expect(fake.keys()).toEqual(['get /@groups']);
  });

  it('has no password reset or CSV on a backend without them', () => {
    const driver = createUsersGroupsRestApiDriver(fakeRequest({}).request, {
      siteType: 'Site',
      directRoles: false,
    });
    expect(driver.resetPassword).toBeUndefined();
    expect(driver.resetPasswords).toBeUndefined();
    expect(driver.exportUsersCsv).toBeUndefined();
    expect(driver.importUsersCsv).toBeUndefined();
  });
});

describe('CSV files', () => {
  it('exports what Plone answers', async () => {
    const send = vi.fn(async () => 'id,username\r\nann,ann\r\n');
    const driver = createUsersGroupsRestApiDriver(
      send as unknown as RestApiRequest,
      BACKEND,
    );
    const file = await driver.exportUsersCsv?.();
    expect(await readCsvFile(file as Blob)).toBe('id,username\r\nann,ann\r\n');
    expect(send).toHaveBeenCalledWith('get', '/@users', {
      headers: { Accept: 'text/csv' },
    });
  });

  const file = () =>
    csvBlob(
      'username,email,roles,groups\n' +
        'ann,ann@x.org,"Member,Editor","news,press"\n' +
        'bob,bob@x.org,,news\n' +
        'cat,cat@x.org,,\n',
    );
  const run = (routes: Record<string, Handler>) => {
    const fake = fakeRequest(routes);
    const driver = createUsersGroupsRestApiDriver(fake.request, BACKEND);
    return { fake, answer: driver.importUsersCsv?.(file()) };
  };
  const answered = {
    items: [{ id: 'ann' }, { error: { message: 'In use' } }, { id: 'cat' }],
  };

  it('creates the users without their groups, and then adds them', async () => {
    const { fake, answer } = run({
      'post /@users': answered,
      'patch /@groups/news': {},
      'patch /@groups/press': () => {
        throw refused(400, 'No');
      },
    });
    expect(await answer).toEqual({
      rows: [
        { line: 2, userId: 'ann' },
        { line: 3, error: 'In use' },
        { line: 4, userId: 'cat' },
      ],
      validationErrors: [],
      groups: {
        succeeded: ['news'],
        failed: [{ id: 'press', status: 400, details: 'No' }],
        skipped: [],
      },
    });
    const sent = fake.dataOf('post /@users')[0] as FormData;
    const upload = sent.get('file') as File;
    expect(upload.type).toBe('text/csv');
    expect(await readCsvFile(upload)).toBe(
      'username,email,roles\r\nann,ann@x.org,"Member,Editor"\r\n' +
        'bob,bob@x.org,\r\ncat,cat@x.org,\r\n',
    );
    // Only the ones that were created.
    expect(fake.dataOf('patch /@groups/news')).toEqual([
      { users: { ann: true } },
    ]);
  });

  it('reads the rows of a 400: the status is only the last one', async () => {
    const { answer } = run({
      'post /@users': () => {
        throw { status: 400, data: answered };
      },
      'patch /@groups/news': {},
      'patch /@groups/press': {},
    });
    expect((await answer)?.rows.map(({ userId }) => userId)).toEqual([
      'ann',
      undefined,
      'cat',
    ]);
  });

  it('says why Plone refused the file', async () => {
    const problem = { field: 'email', message: 'Email is required.' };
    const { fake, answer } = run({
      'post /@users': () => {
        throw { status: 400, data: { error: { errors: [problem, problem] } } };
      },
    });
    expect(await answer).toMatchObject({
      rows: [],
      validationErrors: [
        { line: null, column: 'email', message: 'Email is required.' },
      ],
    });
    expect(fake.keys()).toEqual(['post /@users']);
  });

  it('fails when Plone refuses the request', async () => {
    const { answer } = run({
      'post /@users': () => {
        throw refused(401, 'Too many roles specified.');
      },
    });
    await expect(answer).rejects.toMatchObject({
      status: 401,
      message: 'Too many roles specified.',
    });
  });
});

describe('createUsersGroupsRestApiDriver: memberships and groups', () => {
  it('changes the members of a group in one PATCH, and nothing when empty', async () => {
    const fake = fakeRequest({ 'patch /@groups/Editors': null });
    const driver = createUsersGroupsRestApiDriver(fake.request, BACKEND);
    await driver.changeMembers('Editors', { a: true, b: true, c: false });
    await driver.changeMembers('Editors', {});
    expect(fake.dataOf('patch /@groups/Editors')).toEqual([
      { users: { a: true, b: true, c: false } },
    ]);
  });

  it('changes the groups of a user with one PATCH per group', async () => {
    const fake = fakeRequest({
      'patch /@groups/Editors': null,
      'patch /@groups/Press': refused(400, 'No'),
    });
    const result = await createUsersGroupsRestApiDriver(
      fake.request,
      BACKEND,
    ).changeMemberships('anna', {
      Editors: true,
      Press: false,
    });
    expect(result.succeeded).toEqual(['Editors']);
    expect(result.failed).toEqual([
      { id: 'Press', status: 400, details: 'No' },
    ]);
    expect(fake.dataOf('patch /@groups/Press')).toEqual([
      { users: { anna: false } },
    ]);
  });

  it('creates a group without pseudo-roles', async () => {
    const fake = fakeRequest({ 'post /@groups': group('New', ['Editor']) });
    const created = await createUsersGroupsRestApiDriver(
      fake.request,
      BACKEND,
    ).createGroup({
      id: 'New',
      title: 'New',
      roles: ['Editor', 'Authenticated'],
    });
    expect(created.id).toBe('New');
    expect(fake.dataOf('post /@groups')[0]).toMatchObject({
      groupname: 'New',
      roles: ['Editor'],
    });
  });
});

describe('createUsersGroupsRestApiDriver: updating groups', () => {
  const graph = {
    'get /@groups': [
      group('Editors', ['Editor'], ['Press']),
      group('Press', ['Editor', 'Contributor']),
      group('a', [], ['b']),
      group('b', [], ['a']),
    ],
  };

  it("saves a group's own roles only, not its parents'", async () => {
    const fake = fakeRequest({
      ...graph,
      'patch /@groups/Press': null,
      'get /@groups/Press': group('Press', ['Editor', 'Contributor', 'Reader']),
    });
    const driver = createUsersGroupsRestApiDriver(fake.request, BACKEND);
    const result = await driver.updateGroup('Press', {
      roles: ['Editor', 'Contributor', 'Reader'],
    });
    expect(fake.dataOf('patch /@groups/Press')).toEqual([
      { roles: ['Contributor', 'Reader'] },
    ]);
    expect(result.notSaved).toEqual([]);
  });

  it('rejects for a group in a loop, without saving', async () => {
    const fake = fakeRequest({ ...graph });
    await expect(
      createUsersGroupsRestApiDriver(fake.request, BACKEND).updateGroup('a', {
        roles: ['Reader'],
      }),
    ).rejects.toThrow(/loop/);
    expect(fake.keys().some((k) => k.startsWith('patch'))).toBe(false);
  });

  it('Given a group with an email, when it is saved with an empty email and Plone answers 204 without applying it, then notSaved is [email]', async () => {
    const fake = fakeRequest({
      'patch /@groups/Editors': null,
      'get /@groups/Editors': group('Editors', ['Editor'], [], {
        email: 'editors@example.com',
      }),
    });
    const result = await createUsersGroupsRestApiDriver(
      fake.request,
      BACKEND,
    ).updateGroup('Editors', { email: '' });
    expect(result.notSaved).toEqual(['email']);
    expect(result.group.email).toBe('editors@example.com');
    expect(fake.keys()).toEqual([
      'patch /@groups/Editors',
      'get /@groups/Editors',
    ]);
  });

  it('reports no problem for a title that stuck', async () => {
    const fake = fakeRequest({
      'patch /@groups/Editors': null,
      'get /@groups/Editors': group('Editors', ['Editor'], [], {
        title: 'Writers',
      }),
    });
    const result = await createUsersGroupsRestApiDriver(
      fake.request,
      BACKEND,
    ).updateGroup('Editors', { title: 'Writers' });
    expect(result.notSaved).toEqual([]);
  });

  it('reports roles that did not stick', async () => {
    const fake = fakeRequest({
      ...graph,
      'patch /@groups/Editors': null,
      'get /@groups/Editors': group('Editors', ['Editor']),
    });
    const result = await createUsersGroupsRestApiDriver(
      fake.request,
      BACKEND,
    ).updateGroup('Editors', { roles: ['Reader'] });
    expect(result.notSaved).toEqual(['roles']);
  });
});
