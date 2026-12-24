import {
  groupRoleAssignments,
  groupRoleOptions,
  intendedRoles,
} from './groupForm';
import { buildGroupIndex } from './groupGraph';
import type { GroupNode, Viewer } from './types';

const node = (
  id: string,
  roles: string[],
  memberGroups: string[] = [],
): GroupNode => ({
  id,
  title: `${id} title`,
  roles,
  memberGroups,
  memberCount: memberGroups.length,
  isSpecial: false,
});
// newsroom < press < editors, with the roles as Plone reports them.
const index = buildGroupIndex([
  node('editors', ['Editor'], ['press']),
  node('press', ['Editor'], ['newsroom']),
  node('newsroom', ['Contributor', 'Editor']),
  node('admins', ['Site Administrator', 'Retired']),
]);
const roles = [
  'Contributor',
  'Editor',
  'Manager',
  'Reviewer',
  'Site Administrator',
].map((id) => ({ id, title: id }));
const manager: Viewer = { id: 'max', roles: ['Manager'], groups: [] };

const optionsOf = (
  groupId: string | undefined,
  viewer = manager,
  edits: Record<string, boolean> = {},
) =>
  Object.fromEntries(
    groupRoleOptions({ groupId, roles, edits, viewer, index }).map((option) => [
      option.id,
      option,
    ]),
  );

describe('groupRoleAssignments', () => {
  it('names the group that holds an inherited role, through any chain', () => {
    expect(groupRoleAssignments('newsroom', index)).toMatchObject([
      { role: 'Contributor', direct: true, inheritedFrom: [] },
      {
        role: 'Editor',
        direct: false,
        inheritedFrom: [{ id: 'editors', title: 'editors title' }],
      },
    ]);
  });

  it('is empty for a group the index does not have', () => {
    expect(groupRoleAssignments('nobody', index)).toEqual([]);
  });
});

describe('intendedRoles', () => {
  it("applies the edits to the group's own roles only", () => {
    expect(
      intendedRoles('newsroom', { Reviewer: true, Contributor: false }, index),
    ).toEqual(['Reviewer']);
  });
});

describe('groupRoleOptions', () => {
  it("doesn't let a parent's role be changed", () => {
    const options = optionsOf('newsroom');
    expect(options.Editor).toMatchObject({
      isSelected: true,
      isDisabled: true,
      inheritedFrom: [{ id: 'editors' }],
    });
    expect(options.Contributor).toMatchObject({
      isSelected: true,
      isDisabled: false,
    });
  });

  it('keeps Manager from a Site Administrator, also for a new group', () => {
    const viewer = { ...manager, roles: ['Site Administrator'] };
    for (const groupId of ['editors', undefined]) {
      expect(optionsOf(groupId, viewer).Manager).toMatchObject({
        isDisabled: true,
        reason: 'managerOnly',
      });
    }
    expect(optionsOf(undefined, manager).Manager.isDisabled).toBe(false);
  });

  it('keeps the role that gives the viewer access, and only there', () => {
    const viewer = {
      id: 'sam',
      roles: ['Site Administrator'],
      groups: ['admins'],
    };
    const options = optionsOf('admins', viewer);
    expect(options['Site Administrator']).toMatchObject({
      isSelected: true,
      isDisabled: true,
      reason: 'ownAccess',
    });
    expect(options.Reviewer.isDisabled).toBe(false);
    expect(optionsOf('admins')['Site Administrator'].isDisabled).toBe(false);
  });

  it('offers a role the site no longer has, to take it away', () => {
    expect(optionsOf('admins').Retired).toMatchObject({ isSelected: true });
    expect(optionsOf('editors').Retired).toBeUndefined();
  });
});
