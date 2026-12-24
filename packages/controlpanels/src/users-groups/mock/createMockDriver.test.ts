import { describe, expect, it } from 'vitest';
import { buildGroupIndex } from '../groupGraph';
import { rolePatch } from '../roles';
import {
  createUsersGroupsMockDriver,
  storedRolesAfterPatch,
  type MockGroup,
} from './createMockDriver';

const group = (
  id: string,
  roles: string[],
  members: string[] = [],
  email = '',
): MockGroup => ({ id, title: id, description: '', email, roles, members });

describe('the mock driver', () => {
  it('inherits roles through two levels of groups, and reports them transitively', async () => {
    const driver = createUsersGroupsMockDriver();
    const bob = await driver.getUser('bob');
    expect(bob.groups.map((g) => g.id)).toEqual([
      'Editors',
      'Newsroom',
      'Press office',
    ]);
    expect(bob.roles.map((r) => r.role)).toEqual(['Contributor', 'Editor']);
    expect(
      bob.roles.every((r) => !r.direct && r.inheritedFrom.length > 0),
    ).toBe(true);
    const press = await driver.getGroup('Press office');
    expect(press.roles).toEqual(['Editor']);
    const graph = buildGroupIndex(await driver.listGroupGraph());
    expect(graph.Newsroom.parents).toEqual(['Press office']);
    expect(graph.Newsroom.ownRoles).toEqual(['Contributor']);
  });

  it('has AuthenticatedUsers without roles and members, and hides it from users', async () => {
    const driver = createUsersGroupsMockDriver();
    expect(await driver.getGroup('AuthenticatedUsers')).toMatchObject({
      roles: [],
      isSpecial: true,
    });
    expect(
      (await driver.getUser('anna')).groups.map((g) => g.id),
    ).not.toContain('AuthenticatedUsers');
  });

  it('searches by name and email, by group (also nested) and pages with mayHaveMore', async () => {
    const driver = createUsersGroupsMockDriver();
    expect(
      (await driver.searchUsers({ search: 'ANNA' })).items.map((u) => u.id),
    ).toEqual(['anna']);
    expect(
      (await driver.searchUsers({ search: 'luca.rossi+test@' })).items.map(
        (u) => u.id,
      ),
    ).toEqual(['luca.rossi+test@example.com']);
    expect(
      (await driver.searchUsers({ groups: ['Editors'] })).items
        .map((u) => u.id)
        .sort(),
    ).toEqual(['anna', 'bob', 'dora']);
    const page = await driver.searchUsers({ limit: 5 });
    expect(page.items).toHaveLength(5);
    expect(page.mayHaveMore).toBe(true);
  });

  it('shows ids and unsplit roles in lists with many groups', async () => {
    const driver = createUsersGroupsMockDriver({
      data: { settings: { ...createSettings(), manyGroups: true } },
    });
    const [anna] = (await driver.searchUsers({ search: 'anna' })).items;
    expect(anna.rolesResolved).toBe(false);
    expect(anna.groups).toEqual([{ id: 'Editors', title: 'Editors' }]);
  });

  it('ignores groups when creating a user, then adds them one by one', async () => {
    const driver = createUsersGroupsMockDriver({
      actingAs: 'siteAdministrator',
    });
    const { user: created, memberships } = await driver.createUser({
      username: 'nina',
      email: 'nina@example.com',
      sendPasswordReset: true,
      roles: [],
      groups: ['Editors', 'Administrators', 'Nope'],
    });
    expect(created.roles.map((r) => r.role)).toEqual(['Editor', 'Member']);
    expect(memberships.succeeded).toEqual(['Editors']);
    expect(memberships.failed.map((f) => [f.id, f.status])).toEqual([
      ['Administrators', 400],
      ['Nope', 400],
    ]);
    await expect(
      driver.createUser({
        username: 'nina',
        email: 'x@y.it',
        sendPasswordReset: true,
        roles: [],
        groups: [],
      }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('Anna end to end: Reviewer saved, then leaving Editors leaves only Reviewer', async () => {
    const driver = createUsersGroupsMockDriver();
    await driver.updateUser('anna', { roles: { Contributor: true } });
    const after = await driver.getUser('anna');
    // Editor stays inherited, Reviewer and Contributor are direct.
    expect(after.roles.find((r) => r.role === 'Editor')?.direct).toBe(false);
    await driver.changeMemberships('anna', { Editors: false });
    const left = await driver.getUser('anna');
    expect(left.roles.map((r) => r.role)).toEqual(['Contributor', 'Reviewer']);
    expect(left.roles.every((r) => r.direct)).toBe(true);
  });

  it('stores a role patch as effective minus false plus true', () => {
    expect(
      storedRolesAfterPatch(['Contributor', 'Editor'], {
        Reviewer: true,
        Editor: false,
      }),
    ).toEqual(['Contributor', 'Reviewer']);
    // The naive patch would have kept the inherited role as direct.
    expect(storedRolesAfterPatch(['Editor'], { Reviewer: true })).toEqual([
      'Editor',
      'Reviewer',
    ]);
    expect(rolePatch([], {}, false)).toEqual({});
  });

  it('refuses a Site Administrator what Plone refuses', async () => {
    const driver = createUsersGroupsMockDriver({
      actingAs: 'siteAdministrator',
    });
    await expect(
      driver.updateUser('marco', { roles: { Reviewer: true } }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      driver.updateUser('marco', { properties: { email: 'x@y.it' } }),
    ).rejects.toMatchObject({ status: 403 });
    // A role change that keeps Manager, or changes nothing, is accepted on a Manager.
    await driver.updateUser('marco', { roles: { Manager: true } });
    // Editor is accepted on update...
    await driver.updateUser('bob', { roles: { Reviewer: true } });
    // ...and refused at creation.
    await expect(
      driver.createUser({
        username: 'k',
        email: 'k@y.it',
        sendPasswordReset: true,
        roles: ['Editor'],
        groups: [],
      }),
    ).rejects.toMatchObject({ status: 401 });
    await expect(
      driver.changeMembers('Administrators', { bob: true }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      driver.createGroup({ id: 'G', title: 'G', roles: ['Manager'] }),
    ).rejects.toMatchObject({ status: 400 });
    expect(await driver.deleteUsers(['marco', 'bob'])).toMatchObject({
      succeeded: ['bob'],
      failed: [{ id: 'marco', status: 400 }],
    });
    expect(
      (await driver.deleteGroups(['Administrators'])).failed[0].status,
    ).toBe(400);
  });

  it('ignores an empty email on a group, and says it did not stick', async () => {
    const driver = createUsersGroupsMockDriver();
    const result = await driver.updateGroup('Editors', { email: '' });
    expect(result.notSaved).toEqual(['email']);
    expect(result.group.email).toBe('editors@example.com');
    expect(
      (await driver.updateGroup('Editors', { title: 'Writers' })).notSaved,
    ).toEqual([]);
  });

  it("saves a group's own roles only", async () => {
    const driver = createUsersGroupsMockDriver();
    const result = await driver.updateGroup('Newsroom', {
      roles: ['Contributor', 'Editor', 'Reader'],
    });
    expect(result.group.roles).toEqual(['Contributor', 'Editor', 'Reader']);
    const graph = buildGroupIndex(await driver.listGroupGraph());
    expect(graph.Newsroom.ownRoles).toEqual(['Contributor', 'Reader']);
    expect(result.notSaved).toEqual([]);
  });

  it('records the options of deleteUsers', async () => {
    const driver = createUsersGroupsMockDriver();
    await driver.deleteUsers(['alice']);
    await driver.deleteUsers(['carlo'], {
      deleteLocalRoles: false,
      deleteMemberAreas: true,
    });
    expect(driver.deleteUsersCalls).toEqual([
      { ids: ['alice'] },
      { ids: ['carlo'], deleteLocalRoles: false, deleteMemberAreas: true },
    ]);
    expect((await driver.searchUsers({ search: 'alice' })).items).toEqual([]);
  });

  it('accepts nesting loops, like Plone, and lists them in the graph', async () => {
    const driver = createUsersGroupsMockDriver({
      data: {
        users: [],
        groups: [group('a', ['Editor'], ['b']), group('b', [], [])],
      },
    });
    await driver.changeMembers('b', { a: true });
    const nodes = await driver.listGroupGraph();
    expect(nodes.find((n) => n.id === 'b')?.memberGroups).toEqual(['a']);
    expect(nodes.find((n) => n.id === 'a')?.memberGroups).toEqual(['b']);
  });

  it('answers with copies', async () => {
    const driver = createUsersGroupsMockDriver();
    const first = await driver.getUser('anna');
    first.fullname = 'Changed';
    expect((await driver.getUser('anna')).fullname).toBe('Anna Rossi');
  });

  it('has every capability but exactRoles by default, and can turn them off', () => {
    const driver = createUsersGroupsMockDriver();
    expect(driver.capabilities).toEqual({
      passwordReset: true,
      setPassword: true,
      localRolesCleanup: true,
      exactRoles: false,
      csvExport: true,
      csvImport: true,
      nestedGroups: true,
    });
    expect(driver.resetPassword).toBeDefined();
    const basic = createUsersGroupsMockDriver({
      capabilities: { passwordReset: false, csvExport: false },
    });
    expect(basic.capabilities.passwordReset).toBe(false);
    expect(basic.resetPassword).toBeUndefined();
    expect(basic.exportUsersCsv).toBeUndefined();
  });
});

function createSettings() {
  return {
    manyUsers: false,
    manyGroups: false,
    useEmailAsLogin: false,
    enableUserPwdChoice: false,
    userFolders: false,
  };
}
