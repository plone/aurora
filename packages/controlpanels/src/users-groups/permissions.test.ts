import { describe, expect, it } from 'vitest';
import { buildGroupIndex } from './groupGraph';
import {
  afterChange,
  assignableRoles,
  assignableRolesAtCreation,
  bulkExclusions,
  canAddToGroup,
  canAdminister,
  grantsManagerTransitively,
  groupAccess,
  groupChangesCheck,
  isManager,
  userAccess,
  viewerFrom,
  wouldLockOut,
} from './permissions';
import type { GroupNode, RoleInfo, Viewer } from './types';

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
  node('Administrators', ['Manager'], ['Ops']),
  node('Ops', ['Manager']),
  node('Editors', ['Editor'], ['Press']),
  node('Press', ['Editor']),
  node('AuthenticatedUsers', []),
  node('a', [], ['b']),
  node('b', [], ['a']),
]);

const roles: RoleInfo[] = [
  'Contributor',
  'Editor',
  'Member',
  'Manager',
  'Site Administrator',
].map((id) => ({ id, title: id }));

const manager: Viewer = { id: 'root', roles: ['Manager'], groups: [] };
const siteAdmin: Viewer = {
  id: 'sara',
  roles: ['Site Administrator'],
  groups: [],
};
const member: Viewer = { id: 'bob', roles: ['Member'], groups: [] };

const unavailable = (list: ReturnType<typeof assignableRoles>) =>
  Object.fromEntries(
    list.filter((role) => role.reason).map((role) => [role.id, role.reason]),
  );

describe('who may administer', () => {
  it('knows Managers and Site Administrators', () => {
    expect(isManager(manager)).toBe(true);
    expect(isManager(siteAdmin)).toBe(false);
    expect(canAdminister(siteAdmin)).toBe(true);
    expect(canAdminister(member)).toBe(false);
  });

  it('takes the viewer from a loaded user', () => {
    expect(
      viewerFrom({
        id: 'anna',
        roles: [
          {
            role: 'Editor',
            direct: false,
            inheritedFrom: [],
            uncertain: true,
            sourceNotReported: false,
          },
        ],
        groups: [{ id: 'Editors', title: 'Editors' }],
      }),
    ).toEqual({ id: 'anna', roles: ['Editor'], groups: ['Editors'] });
  });
});

describe('assignableRoles', () => {
  it('lets a Manager give every role', () => {
    expect(unavailable(assignableRoles(manager, roles))).toEqual({});
  });

  it('keeps the Manager role from a Site Administrator', () => {
    expect(unavailable(assignableRoles(siteAdmin, roles))).toEqual({
      Manager: 'managerOnly',
    });
  });

  it('gives nothing to someone who cannot administer', () => {
    expect(
      Object.keys(unavailable(assignableRoles(member, roles))),
    ).toHaveLength(roles.length);
  });
});

describe('assignableRolesAtCreation', () => {
  it('Given a Site Administrator who holds only Site Administrator, when adding a user, then Editor is unavailable, Member and Site Administrator are assignable, Manager is managerOnly', () => {
    expect(unavailable(assignableRolesAtCreation(siteAdmin, roles))).toEqual({
      Contributor: 'roleNotHeld',
      Editor: 'roleNotHeld',
      Manager: 'managerOnly',
    });
  });

  it('lets a Manager give every role', () => {
    expect(unavailable(assignableRolesAtCreation(manager, roles))).toEqual({});
  });
});

describe('groupChangesCheck', () => {
  it('blocks emptying the email of a group that has one', () => {
    expect(groupChangesCheck({ email: 'a@b.it' }, { email: ' ' })).toEqual({
      blocked: true,
      field: 'email',
      reason: 'emailNotRemovable',
    });
  });

  it('allows changing an email, other fields, and an empty email on a group without one', () => {
    expect(groupChangesCheck({ email: 'a@b.it' }, { email: 'c@d.it' })).toEqual(
      { blocked: false },
    );
    expect(groupChangesCheck({ email: 'a@b.it' }, { title: 'X' })).toEqual({
      blocked: false,
    });
    expect(groupChangesCheck({ email: '' }, { email: '' })).toEqual({
      blocked: false,
    });
  });
});

describe('userAccess', () => {
  it('Given a Site Administrator, when they open a Manager (also only through Administrators), then edit, credentials and delete are unavailable with protectedUser', () => {
    for (const target of [
      { id: 'm', roles: ['Manager'] },
      {
        id: 'm',
        roles: [
          {
            role: 'Manager',
            direct: false,
            inheritedFrom: [{ id: 'Administrators', title: 'Administrators' }],
            uncertain: true,
            sourceNotReported: false,
          },
        ],
      },
    ]) {
      expect(userAccess(siteAdmin, target)).toEqual({
        edit: false,
        credentials: false,
        delete: false,
        reason: 'protectedUser',
      });
    }
  });

  it('lets a Manager change another Manager', () => {
    expect(userAccess(manager, { id: 'm', roles: ['Manager'] })).toEqual({
      edit: true,
      credentials: true,
      delete: true,
    });
  });

  it('keeps the viewer from deleting themselves', () => {
    expect(userAccess(manager, { id: 'root', roles: ['Manager'] })).toEqual({
      edit: true,
      credentials: true,
      delete: false,
      reason: 'self',
    });
  });

  it('gives nothing to someone who cannot administer', () => {
    expect(userAccess(member, { id: 'x', roles: [] })).toMatchObject({
      edit: false,
      reason: 'noAccess',
    });
  });
});

describe('bulkExclusions', () => {
  const targets = [
    { id: 'm', roles: ['Manager'] },
    { id: 'sara', roles: ['Site Administrator'] },
    { id: 'anna', roles: ['Editor'] },
  ];

  it('leaves out Managers, and the viewer when deleting', () => {
    expect(bulkExclusions(siteAdmin, 'delete', targets)).toEqual([
      { id: 'm', reason: 'protected' },
      { id: 'sara', reason: 'self' },
    ]);
    expect(bulkExclusions(siteAdmin, 'roles', targets)).toEqual([
      { id: 'm', reason: 'protected' },
    ]);
    expect(bulkExclusions(siteAdmin, 'resetPassword', targets)).toEqual([
      { id: 'm', reason: 'protected' },
    ]);
  });

  it('leaves out only the viewer for a Manager', () => {
    expect(
      bulkExclusions(manager, 'delete', [
        ...targets,
        { id: 'root', roles: ['Manager'] },
      ]),
    ).toEqual([{ id: 'root', reason: 'self' }]);
  });
});

describe('groupAccess', () => {
  const access = (viewer: Viewer, id: string, isSpecial = false) =>
    groupAccess(viewer, { id, isSpecial }, index);

  it('protects a group that gives Manager, but lets its properties be edited', () => {
    expect(access(siteAdmin, 'Administrators')).toEqual({
      properties: true,
      roles: false,
      members: false,
      delete: false,
      reason: 'protectedGroup',
      rolesReason: 'protectedGroup',
    });
  });

  it('protects a group inside a Manager group (transitively)', () => {
    expect(access(siteAdmin, 'Ops').reason).toBe('protectedGroup');
    expect(access(manager, 'Ops')).toEqual({
      properties: true,
      roles: true,
      members: true,
      delete: true,
    });
  });

  it('makes AuthenticatedUsers special and its roles not reported', () => {
    expect(access(manager, 'AuthenticatedUsers', true)).toEqual({
      properties: false,
      roles: false,
      members: false,
      delete: false,
      reason: 'specialGroup',
      rolesReason: 'rolesNotReported',
    });
  });

  it('makes the roles of a group in a loop read-only', () => {
    expect(access(manager, 'a')).toMatchObject({
      roles: false,
      reason: 'loop',
    });
  });

  it('knows an unknown group, and a viewer without access', () => {
    expect(access(manager, 'nope').reason).toBe('unknownGroup');
    expect(access(member, 'Editors').reason).toBe('noAccess');
  });
});

describe('grantsManagerTransitively', () => {
  it('says whether a group gives Manager, or undefined for an unknown group', () => {
    expect(grantsManagerTransitively('Administrators', index)).toBe(true);
    expect(grantsManagerTransitively('Ops', index)).toBe(true);
    expect(grantsManagerTransitively('Editors', index)).toBe(false);
    expect(grantsManagerTransitively('nope', index)).toBeUndefined();
  });
});

describe('canAddToGroup', () => {
  const user = { id: 'anna', type: 'user' as const };

  it('Given a Site Administrator, when they try to add someone to a group that grants Manager (directly or through nesting) then it is unavailable with grantsManager', () => {
    expect(canAddToGroup(siteAdmin, 'Administrators', user, index)).toEqual({
      allowed: false,
      reason: 'grantsManager',
    });
    expect(canAddToGroup(siteAdmin, 'Ops', user, index)).toEqual({
      allowed: false,
      reason: 'grantsManager',
    });
  });

  it('lets a Manager add to it', () => {
    expect(canAddToGroup(manager, 'Administrators', user, index)).toEqual({
      allowed: true,
    });
  });

  it('gives nothing to someone who cannot administer', () => {
    expect(
      canAddToGroup(member, 'Editors', { id: 'x', type: 'user' }, index),
    ).toEqual({ allowed: false, reason: 'noAccess' });
  });

  it('refuses a group that would loop, a special group and an unknown one', () => {
    const group = (id: string) => ({ id, type: 'group' as const });
    expect(canAddToGroup(manager, 'Press', group('Editors'), index)).toEqual({
      allowed: false,
      reason: 'loop',
    });
    expect(canAddToGroup(manager, 'Editors', group('Editors'), index)).toEqual({
      allowed: false,
      reason: 'loop',
    });
    expect(canAddToGroup(manager, 'AuthenticatedUsers', user, index)).toEqual({
      allowed: false,
      reason: 'specialGroup',
    });
    expect(
      canAddToGroup(manager, 'Editors', group('AuthenticatedUsers'), index),
    ).toEqual({ allowed: false, reason: 'specialGroup' });
    expect(canAddToGroup(manager, 'nope', user, index)).toEqual({
      allowed: false,
      reason: 'unknownGroup',
    });
  });
});

describe('wouldLockOut', () => {
  const viaGroup: Viewer = {
    id: 'mia',
    roles: ['Manager'],
    groups: ['Administrators'],
  };
  const both: Viewer = { ...viaGroup, roles: ['Manager'] };

  it('Given a Manager, when they remove their own Manager role then blocked ownAccess; when they delete themselves then blocked self', () => {
    expect(
      wouldLockOut(
        manager,
        { kind: 'userRoles', userId: 'root', roles: { Manager: false } },
        index,
      ),
    ).toEqual({ blocked: true, reason: 'ownAccess' });
    expect(
      wouldLockOut(manager, { kind: 'deleteUsers', ids: ['x', 'root'] }, index),
    ).toEqual({ blocked: true, reason: 'self' });
  });

  it('blocks leaving the group that gives the Manager role, when nothing else does', () => {
    expect(
      wouldLockOut(
        viaGroup,
        {
          kind: 'memberships',
          userId: 'mia',
          groups: { Administrators: false },
        },
        index,
      ),
    ).toEqual({ blocked: true, reason: 'ownAccess' });
    expect(
      wouldLockOut(
        viaGroup,
        {
          kind: 'members',
          groupId: 'Administrators',
          principals: { mia: false },
        },
        index,
      ),
    ).toEqual({ blocked: true, reason: 'ownAccess' });
  });

  it('does not block leaving a group when the role is also direct, unless the role is both (conservative)', () => {
    // Direct Manager, in a group that doesn't give it: free to leave.
    const direct: Viewer = {
      id: 'mia',
      roles: ['Manager'],
      groups: ['Editors'],
    };
    expect(
      wouldLockOut(
        direct,
        { kind: 'memberships', userId: 'mia', groups: { Editors: false } },
        index,
      ),
    ).toEqual({ blocked: false });
    // Manager both directly and through Administrators: the panel can't tell, so it blocks.
    expect(
      wouldLockOut(
        both,
        {
          kind: 'memberships',
          userId: 'mia',
          groups: { Administrators: false },
        },
        index,
      ),
    ).toEqual({ blocked: true, reason: 'ownAccess' });
  });

  it("blocks taking the viewer's own group out of a parent that gives access", () => {
    const viewer: Viewer = {
      id: 'mia',
      roles: ['Manager'],
      groups: ['Ops', 'Administrators'],
    };
    expect(
      wouldLockOut(
        viewer,
        {
          kind: 'members',
          groupId: 'Administrators',
          principals: { Ops: false },
        },
        index,
      ),
    ).toEqual({ blocked: true, reason: 'ownAccess' });
  });

  it('blocks deleting the group that gives access, or saving its roles without Manager', () => {
    expect(
      wouldLockOut(
        viaGroup,
        { kind: 'deleteGroups', ids: ['Administrators'] },
        index,
      ),
    ).toEqual({ blocked: true, reason: 'ownAccess' });
    expect(
      wouldLockOut(
        viaGroup,
        { kind: 'groupRoles', groupId: 'Administrators', roles: ['Editor'] },
        index,
      ),
    ).toEqual({ blocked: true, reason: 'ownAccess' });
    expect(
      wouldLockOut(
        viaGroup,
        {
          kind: 'groupRoles',
          groupId: 'Administrators',
          roles: ['Manager', 'Editor'],
        },
        index,
      ),
    ).toEqual({ blocked: false });
  });

  it('does not block changes to other users and groups', () => {
    expect(
      wouldLockOut(
        manager,
        { kind: 'userRoles', userId: 'anna', roles: { Manager: false } },
        index,
      ),
    ).toEqual({ blocked: false });
    expect(
      wouldLockOut(manager, { kind: 'deleteUsers', ids: ['anna'] }, index),
    ).toEqual({ blocked: false });
    expect(
      wouldLockOut(viaGroup, { kind: 'deleteGroups', ids: ['Editors'] }, index),
    ).toEqual({ blocked: false });
  });

  it('does not block deleting a group nested in the one that gives access, when the viewer is not in it', () => {
    // Ops is inside Administrators, but the viewer is only in Administrators.
    expect(
      wouldLockOut(viaGroup, { kind: 'deleteGroups', ids: ['Ops'] }, index),
    ).toEqual({ blocked: false });
  });

  describe('with a group of the viewer that the index does not have', () => {
    const viaUnknown: Viewer = {
      id: 'mia',
      roles: ['Manager'],
      groups: ['Admins2'],
    };

    it('blocks leaving it, as the Manager role may come only from it', () => {
      expect(
        wouldLockOut(
          viaUnknown,
          { kind: 'memberships', userId: 'mia', groups: { Admins2: false } },
          index,
        ),
      ).toEqual({ blocked: true, reason: 'ownAccess' });
      expect(
        wouldLockOut(
          viaUnknown,
          { kind: 'deleteGroups', ids: ['Admins2'] },
          index,
        ),
      ).toEqual({ blocked: true, reason: 'ownAccess' });
    });

    it('blocks leaving any group, since what is reached only through it is unknown', () => {
      const both: Viewer = {
        id: 'mia',
        roles: ['Manager'],
        groups: ['Admins2', 'Administrators'],
      };
      expect(
        wouldLockOut(
          both,
          { kind: 'memberships', userId: 'mia', groups: { Gone: false } },
          index,
        ),
      ).toEqual({ blocked: true, reason: 'ownAccess' });
    });

    it('blocks leaving a known group that an unknown group, giving Manager, may contain', () => {
      // Admins2 gives Manager and contains Ops, but the index doesn't know
      // Admins2 yet: Mia is directly only in Ops.
      const stale = buildGroupIndex([node('Ops', [])]);
      const mia: Viewer = {
        id: 'mia',
        roles: ['Manager'],
        groups: ['Ops', 'Admins2'],
      };
      const blocked = { blocked: true, reason: 'ownAccess' };
      expect(
        wouldLockOut(
          mia,
          { kind: 'memberships', userId: 'mia', groups: { Ops: false } },
          stale,
        ),
      ).toEqual(blocked);
      expect(
        wouldLockOut(
          mia,
          { kind: 'members', groupId: 'Ops', principals: { mia: false } },
          stale,
        ),
      ).toEqual(blocked);
      expect(
        wouldLockOut(mia, { kind: 'deleteGroups', ids: ['Ops'] }, stale),
      ).toEqual(blocked);
    });

    it('blocks removing an admin role of their own, which may be direct', () => {
      expect(
        wouldLockOut(
          viaUnknown,
          { kind: 'userRoles', userId: 'mia', roles: { Manager: false } },
          index,
        ),
      ).toEqual({ blocked: true, reason: 'ownAccess' });
    });

    it('blocks with an empty index, and still lets other users be changed', () => {
      expect(
        wouldLockOut(
          viaGroup,
          {
            kind: 'memberships',
            userId: 'mia',
            groups: { Administrators: false },
          },
          {},
        ),
      ).toEqual({ blocked: true, reason: 'ownAccess' });
      expect(
        wouldLockOut(viaGroup, { kind: 'deleteUsers', ids: ['anna'] }, {}),
      ).toEqual({ blocked: false });
    });

    it('does not block a change that leaves it alone', () => {
      expect(
        wouldLockOut(
          viaUnknown,
          { kind: 'userRoles', userId: 'mia', roles: { Editor: true } },
          index,
        ),
      ).toEqual({ blocked: false });
    });
  });

  it('blocks a Site Administrator removing their own Site Administrator role', () => {
    expect(
      wouldLockOut(
        siteAdmin,
        {
          kind: 'userRoles',
          userId: 'sara',
          roles: { 'Site Administrator': false },
        },
        index,
      ),
    ).toEqual({ blocked: true, reason: 'ownAccess' });
  });

  it('lets the viewer change roles they do not need for access', () => {
    expect(
      wouldLockOut(
        { ...manager, roles: ['Manager', 'Editor'] },
        { kind: 'userRoles', userId: 'root', roles: { Editor: false } },
        index,
      ),
    ).toEqual({ blocked: false });
  });
});

describe('the last Manager of the site', () => {
  // The viewer is Plone's own admin, outside the site.
  const withManagers = (...siteManagers: Viewer[]): Viewer => ({
    ...manager,
    siteManagers,
  });
  const ann: Viewer = { id: 'ann', roles: ['Manager'], groups: [] };
  const mia: Viewer = {
    id: 'mia',
    roles: ['Manager'],
    groups: ['Administrators'],
  };
  const lastManager = { blocked: true, reason: 'lastManager' };
  const deletion = (...ids: string[]) => ({
    kind: 'deleteUsers' as const,
    ids,
  });

  it("can't be deleted, nor lose the role", () => {
    const viewer = withManagers(ann);
    expect(wouldLockOut(viewer, deletion('ann'), index)).toEqual(lastManager);
    expect(
      wouldLockOut(
        viewer,
        { kind: 'userRoles', userId: 'ann', roles: { Manager: false } },
        index,
      ),
    ).toEqual(lastManager);
    expect(userAccess(viewer, { id: 'ann', roles: ['Manager'] })).toMatchObject(
      { edit: true, delete: false, reason: 'lastManager' },
    );
  });

  it("can't lose the group that gives the role", () => {
    const viewer = withManagers(mia);
    for (const change of [
      {
        kind: 'members' as const,
        groupId: 'Administrators',
        principals: { mia: false },
      },
      { kind: 'deleteGroups' as const, ids: ['Administrators'] },
    ]) {
      expect(wouldLockOut(viewer, change, index)).toEqual(lastManager);
    }
  });

  it('is only protected while there is no other one', () => {
    const viewer = withManagers(ann, mia);
    expect(wouldLockOut(viewer, deletion('ann'), index).blocked).toBe(false);
    expect(wouldLockOut(viewer, deletion('ann', 'mia'), index)).toEqual(
      lastManager,
    );
    expect(
      wouldLockOut(
        afterChange(viewer, deletion('ann'), index),
        deletion('mia'),
        index,
      ),
    ).toEqual(lastManager);
  });

  it("doesn't block anything when the Managers aren't known", () => {
    expect(wouldLockOut(manager, deletion('ann'), index).blocked).toBe(false);
  });
});
