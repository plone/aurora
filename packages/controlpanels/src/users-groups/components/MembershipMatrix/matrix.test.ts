import { buildGroupIndex } from '../../groupGraph';
import type { GroupNode, UserSummary, Viewer } from '../../types';
import {
  matrixGroups,
  membershipCells,
  readFilters,
  unsettled,
  withChanges,
  writeFilters,
  type CellChange,
} from './matrix';

const node = (
  id: string,
  roles: string[] = [],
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
  node('AuthenticatedUsers'),
  node('admins', ['Site Administrator']),
  node('admins2', ['Site Administrator']),
  node('bosses', ['Manager']),
  node('editors', ['Editor'], ['press']),
  node('press', ['Editor']),
]);
const user = (id: string, groups: string[], role = 'Member'): UserSummary => ({
  id,
  username: id,
  fullname: '',
  email: '',
  rolesResolved: true,
  groups: groups.map((group) => ({ id: group, title: group })),
  roles: [
    {
      role,
      direct: true,
      inheritedFrom: [],
      uncertain: false,
      sourceNotReported: false,
    },
  ],
});
const sam: Viewer = {
  id: 'sam',
  roles: ['Site Administrator'],
  groups: ['admins', 'admins2'],
};

describe('the filters in the URL', () => {
  it('come back as they were, and leave the rest alone', () => {
    const filters = {
      search: 'ann & co',
      group: 'Site Admins',
      groupSearch: 'ed',
      onlyTheirs: true,
      mode: 'roles' as const,
    };
    const query = writeFilters('?id=1', filters);
    expect(query).toMatch(/^\?id=1&/);
    expect(readFilters(query)).toEqual(filters);
    expect(writeFilters(query, readFilters(''))).toBe('?id=1');
    expect(writeFilters('?mode=roles', readFilters(''))).toBe('');
  });
});

describe('changes that the users were read without', () => {
  const change = (rest: Partial<CellChange>): CellChange => ({
    userId: 'ann',
    groupId: 'press',
    isMember: true,
    status: 'saving',
    ...rest,
  });

  it('are the ones being saved, or saved after reading', () => {
    const saving = change({});
    const before = change({ status: 'saved', version: 2 });
    const after = change({ status: 'saved', version: 3 });
    const failed = change({ status: 'failed' });
    expect(unsettled([saving, before, after, failed], 2)).toEqual([
      saving,
      after,
    ]);
  });

  it('are added to them', () => {
    const ann = user('ann', ['editors']);
    const ids = (changes: CellChange[]) =>
      withChanges(ann, changes).groups.map(({ id }) => id);
    expect(ids([change({})])).toEqual(['editors', 'press']);
    expect(ids([change({ groupId: 'editors', isMember: false })])).toEqual([]);
    expect(withChanges(ann, [change({ userId: 'bob' })])).toBe(ann);
  });
});

describe('matrixGroups', () => {
  const ids = (options: Partial<Parameters<typeof matrixGroups>[2]>) =>
    matrixGroups(index, [user('ann', ['press'])], {
      groupSearch: '',
      onlyTheirs: false,
      manyGroups: false,
      ...options,
    }).map(({ id }) => id);

  it('has every group but the logged-in users', () => {
    expect(ids({})).toEqual([
      'admins',
      'admins2',
      'bosses',
      'editors',
      'press',
    ]);
  });

  it('can have only the groups of the users, and the one filtered by', () => {
    expect(ids({ onlyTheirs: true })).toEqual(['press']);
    expect(ids({ onlyTheirs: true, group: 'editors' })).toEqual([
      'editors',
      'press',
    ]);
  });

  it('has the other groups only in a search, with many groups', () => {
    expect(ids({ manyGroups: true })).toEqual(['press']);
    expect(ids({ manyGroups: true, groupSearch: 'ADMIN' })).toEqual([
      'admins',
      'admins2',
    ]);
  });
});

describe('membershipCells', () => {
  const cells = (target: UserSummary, leaving: string[] = []) =>
    Object.fromEntries(
      membershipCells(target, Object.values(index), {
        viewer: sam,
        index,
        leaving,
      }).map((cell, i) => [Object.keys(index)[i], cell]),
    );

  it('can change what is direct, and allowed', () => {
    const ann = cells(user('ann', ['editors', 'press']));
    expect(ann.press).toEqual({ isMember: true });
    expect(ann.admins).toEqual({ isMember: false });
    expect(ann.editors).toEqual({
      isMember: true,
      via: { id: 'press', title: 'press' },
    });
    expect(ann.bosses).toMatchObject({ reason: 'protectedGroup' });
    expect(ann.AuthenticatedUsers).toMatchObject({ reason: 'specialGroup' });
  });

  it('locks a Manager for a Site Administrator', () => {
    const boss = cells(user('boss', ['press'], 'Manager'));
    expect(boss.press).toEqual({ isMember: true, reason: 'protectedUser' });
  });

  it('keeps the viewer in the last group that gives them access', () => {
    const own = user('sam', ['admins', 'admins2'], 'Site Administrator');
    expect(cells(own).admins).toEqual({ isMember: true });
    // The other one is being left right now.
    expect(cells(own, ['admins2']).admins).toEqual({
      isMember: true,
      reason: 'ownAccess',
    });
  });
});
