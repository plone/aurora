import {
  errorReport,
  planGroupsDeletion,
  planUsers,
  runBulk,
  type UsersBulkAction,
} from './bulk';
import { buildGroupIndex } from './groupGraph';
import { createUsersGroupsMockDriver } from './mock/createMockDriver';
import type {
  GroupNode,
  GroupSummary,
  RoleAssignment,
  UserSummary,
  Viewer,
} from './types';

const node = (
  id: string,
  roles: string[],
  memberGroups: string[] = [],
): GroupNode => ({
  id,
  title: id,
  roles,
  memberGroups,
  memberCount: 0,
  isSpecial: id === 'AuthenticatedUsers',
});
const index = buildGroupIndex([
  node('AuthenticatedUsers', []),
  node('admins', ['Site Administrator']),
  node('admins2', ['Site Administrator']),
  node('bosses', ['Manager']),
  node('editors', ['Editor'], ['press']),
  node('press', ['Editor']),
]);

const user = (
  id: string,
  {
    direct = [],
    inherited = [],
    groups = [],
    ...rest
  }: {
    direct?: string[];
    inherited?: string[];
    groups?: string[];
    email?: string;
    rolesResolved?: boolean;
  } = {},
): UserSummary => ({
  id,
  username: id,
  fullname: '',
  email: `${id}@example.com`,
  rolesResolved: true,
  groups: groups.map((group) => ({ id: group, title: group })),
  roles: [
    ...direct.map((role): RoleAssignment => ({
      role,
      direct: true,
      inheritedFrom: [],
      uncertain: false,
      sourceNotReported: false,
    })),
    ...inherited.map((role): RoleAssignment => ({
      role,
      direct: false,
      inheritedFrom: [],
      uncertain: true,
      sourceNotReported: false,
    })),
  ],
  ...rest,
});

const sam: Viewer = {
  id: 'sam',
  roles: ['Site Administrator'],
  groups: ['admins'],
};
const samUser = user('sam', {
  inherited: ['Site Administrator'],
  groups: ['admins'],
});
const planOf = (action: UsersBulkAction, ...users: UserSummary[]) =>
  planUsers(action, users, sam, index);

describe('planUsers', () => {
  it('leaves out Managers for a Site Administrator, whatever the change', () => {
    const boss = user('boss', { direct: ['Manager'], groups: ['editors'] });
    const actions: UsersBulkAction[] = [
      { kind: 'addToGroup', groupId: 'press' },
      { kind: 'removeFromGroup', groupId: 'editors' },
      { kind: 'addRole', role: 'Editor' },
      { kind: 'removeRole', role: 'Editor' },
      { kind: 'resetPassword' },
      {
        kind: 'deleteUsers',
        options: { deleteLocalRoles: true, deleteMemberAreas: false },
      },
    ];
    for (const action of actions) {
      expect(planOf(action, boss)).toEqual({
        ids: [],
        skipped: [{ id: 'boss', reason: 'protected' }],
      });
    }
  });

  it('only takes away what is assigned directly', () => {
    expect(
      planOf(
        { kind: 'removeRole', role: 'Editor' },
        user('ann', { direct: ['Editor'] }),
        user('bob', { inherited: ['Editor'] }),
        user('cleo'),
      ),
    ).toEqual({
      ids: ['ann'],
      skipped: [
        { id: 'bob', reason: 'inherited' },
        { id: 'cleo', reason: 'unchanged' },
      ],
    });
    expect(
      planOf(
        { kind: 'removeFromGroup', groupId: 'editors' },
        user('ann', { groups: ['editors'] }),
        user('bob', { groups: ['editors', 'press'] }),
        user('cleo'),
      ),
    ).toEqual({
      ids: ['ann'],
      skipped: [
        { id: 'bob', reason: 'inherited' },
        { id: 'cleo', reason: 'unchanged' },
      ],
    });
  });

  it("sends a role whose source isn't known: the driver finds out", () => {
    expect(
      planOf(
        { kind: 'removeRole', role: 'Editor' },
        user('ann', { inherited: ['Editor'], rolesResolved: false }),
      ).ids,
    ).toEqual(['ann']);
  });

  it('never takes the access of the viewer away', () => {
    expect(
      planOf({ kind: 'removeFromGroup', groupId: 'admins' }, samUser).skipped,
    ).toEqual([{ id: 'sam', reason: 'ownAccess' }]);
    expect(
      planUsers(
        { kind: 'removeRole', role: 'Site Administrator' },
        [user('sam', { direct: ['Site Administrator'] })],
        { ...sam, groups: [] },
        index,
      ).skipped,
    ).toEqual([{ id: 'sam', reason: 'ownAccess' }]);
    expect(
      planOf(
        {
          kind: 'deleteUsers',
          options: { deleteLocalRoles: true, deleteMemberAreas: false },
        },
        samUser,
      ).skipped,
    ).toEqual([{ id: 'sam', reason: 'self' }]);
  });

  it("leaves out who can't get an email", () => {
    expect(
      planOf({ kind: 'resetPassword' }, user('ann', { email: '' })).skipped,
    ).toEqual([{ id: 'ann', reason: 'noEmail' }]);
  });

  it('leaves the site its last Manager', () => {
    const ann = user('ann', { direct: ['Manager'] });
    const bob = user('bob', { direct: ['Manager'] });
    // Plone's own admin, outside the site.
    const root: Viewer = {
      id: 'root',
      roles: ['Manager'],
      groups: [],
      siteManagers: ['ann', 'bob'].map((id) => ({
        id,
        roles: ['Manager'],
        groups: [],
      })),
    };
    const actions: UsersBulkAction[] = [
      { kind: 'removeRole', role: 'Manager' },
      {
        kind: 'deleteUsers',
        options: { deleteLocalRoles: true, deleteMemberAreas: false },
      },
    ];
    for (const action of actions) {
      expect(planUsers(action, [ann, bob], root, index)).toEqual({
        ids: ['ann'],
        skipped: [{ id: 'bob', reason: 'lastManager' }],
      });
    }
  });
});

describe('planGroupsDeletion', () => {
  const group = (id: string) =>
    ({ id, title: id, isSpecial: id === 'AuthenticatedUsers' }) as GroupSummary;

  it('leaves out protected groups', () => {
    expect(
      planGroupsDeletion(
        ['bosses', 'AuthenticatedUsers', 'press'].map(group),
        sam,
        index,
      ),
    ).toEqual({
      ids: ['press'],
      skipped: [
        { id: 'bosses', reason: 'protected' },
        { id: 'AuthenticatedUsers', reason: 'protected' },
      ],
    });
  });

  it('keeps one of the groups that give the viewer access', () => {
    expect(
      planGroupsDeletion(
        ['admins', 'admins2'].map(group),
        { ...sam, groups: ['admins', 'admins2'] },
        index,
      ),
    ).toEqual({
      ids: ['admins'],
      skipped: [{ id: 'admins2', reason: 'ownAccess' }],
    });
  });
});

describe('runBulk', () => {
  it('asks nothing of the backend when everyone is left out', async () => {
    const driver = createUsersGroupsMockDriver();
    const setUsersRoles = vi.spyOn(driver, 'setUsersRoles');
    const skipped = [{ id: 'ann', reason: 'self' as const }];
    expect(
      await runBulk(
        driver,
        { kind: 'addRole', role: 'Editor' },
        { ids: [], skipped },
      ),
    ).toEqual({ succeeded: [], failed: [], skipped });
    expect(setUsersRoles).not.toHaveBeenCalled();
  });

  it('fails for all when the one request fails', async () => {
    const driver = createUsersGroupsMockDriver();
    driver.changeMembers = () =>
      Promise.reject(Object.assign(new Error('No'), { status: 400 }));
    const result = await runBulk(
      driver,
      { kind: 'addToGroup', groupId: 'Editors' },
      { ids: ['bob', 'marco'], skipped: [] },
    );
    expect(result.succeeded).toEqual([]);
    expect(result.failed).toEqual([
      { id: 'bob', status: 400, details: 'No' },
      { id: 'marco', status: 400, details: 'No' },
    ]);
  });
});

describe('errorReport', () => {
  it('has no ids, also inside the messages', () => {
    const report = errorReport('deleteUsers', [
      { id: 'ann', status: 404, details: 'User ann not found' },
      { id: 'ann.lee', status: 404, details: 'User ann.lee not found' },
      { id: 'bob', details: '', kind: 'notApplied' },
    ]);
    expect(report).toBe(
      [
        'deleteUsers: 3 failed',
        '2 x status 404 - User [id] not found',
        '1 x status none - notApplied',
      ].join('\n'),
    );
  });
});
