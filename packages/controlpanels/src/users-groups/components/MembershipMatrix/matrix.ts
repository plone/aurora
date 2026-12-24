import type { GroupIndex, GroupIndexEntry } from '../../groupGraph';
import { membershipsOf } from '../../groupGraph';
import {
  canAddToGroup,
  groupAccess,
  userAccess,
  wouldLockOut,
  type AccessReason,
} from '../../permissions';
import type { GroupMembership, UserSummary, Viewer } from '../../types';

/** What the matrix shows, kept in the URL. */
export interface MatrixFilters {
  /** Finds users. */
  search: string;
  /** Only the users in this group. */
  group?: string;
  /** Finds groups. */
  groupSearch: string;
  /** Only the groups the listed users are in. */
  onlyTheirs: boolean;
  mode: 'groups' | 'roles';
}

/** The filters in the query string of a URL. */
export function readFilters(query: string): MatrixFilters {
  const params = new URLSearchParams(query);
  return {
    search: params.get('search') ?? '',
    group: params.get('group') || undefined,
    groupSearch: params.get('groups') ?? '',
    onlyTheirs: params.get('listed') === '1',
    mode: params.get('mode') === 'roles' ? 'roles' : 'groups',
  };
}

/** The query string with the filters, and whatever else it had. */
export function writeFilters(query: string, filters: MatrixFilters): string {
  const params = new URLSearchParams(query);
  const values = {
    search: filters.search,
    group: filters.group,
    groups: filters.groupSearch,
    listed: filters.onlyTheirs && '1',
    mode: filters.mode === 'roles' && 'roles',
  };
  for (const [name, value] of Object.entries(values)) {
    if (value) params.set(name, value);
    else params.delete(name);
  }
  const text = params.toString();
  return text && `?${text}`;
}

/** A change made in a cell. */
export interface CellChange {
  userId: string;
  groupId: string;
  isMember: boolean;
  /** `saved`: Plone took it, but the users weren't read again yet. */
  status: 'saving' | 'saved' | 'failed';
  /** With `saved`: users read from this version on have it. */
  version?: number;
  /** With `failed`: why. */
  error?: string;
}

/** The changes that `users` read at `version` don't have yet. */
export const unsettled = (changes: readonly CellChange[], version: number) =>
  changes.filter(
    ({ status, version: saved = 0 }) =>
      status === 'saving' || (status === 'saved' && saved > version),
  );

/** A user with the changes that they were read without. */
export function withChanges(
  user: UserSummary,
  changes: readonly CellChange[],
): UserSummary {
  let { groups } = user;
  for (const { userId, groupId, isMember } of changes) {
    if (userId !== user.id) continue;
    groups = groups.filter(({ id }) => id !== groupId);
    if (isMember) groups = [...groups, { id: groupId, title: groupId }];
  }
  return groups === user.groups ? user : { ...user, groups };
}

/** The groups to show as columns, by title. */
export function matrixGroups(
  index: GroupIndex,
  users: readonly UserSummary[],
  {
    groupSearch,
    onlyTheirs,
    group,
    manyGroups,
  }: Pick<MatrixFilters, 'groupSearch' | 'onlyTheirs' | 'group'> & {
    manyGroups: boolean;
  },
): GroupIndexEntry[] {
  const theirs = new Set(
    users.flatMap((user) => user.groups.map(({ id }) => id)),
  );
  if (group) theirs.add(group);
  const needle = groupSearch.toLowerCase();
  // With many groups, the others only show up in a search.
  const isNarrow = onlyTheirs || (manyGroups && !needle);
  return Object.values(index)
    .filter(
      ({ id, title, isSpecial }) =>
        !isSpecial &&
        (!isNarrow || theirs.has(id)) &&
        [id, title].some((text) => text.toLowerCase().includes(needle)),
    )
    .sort((a, b) => a.title.localeCompare(b.title));
}

export interface MembershipCell {
  isMember: boolean;
  /** Why it can't be changed here. */
  reason?: AccessReason;
  /** They are in it through this group, so it can't be changed here either. */
  via?: GroupMembership['via'];
}

/** The cells of a user: whether they are in each group, and if that can change. */
export function membershipCells(
  user: UserSummary,
  groups: readonly GroupIndexEntry[],
  {
    viewer,
    index,
    leaving,
  }: {
    viewer: Viewer;
    index: GroupIndex;
    /** The groups the viewer is leaving, while `viewer` doesn't know yet. */
    leaving: readonly string[];
  },
): MembershipCell[] {
  const memberships = new Map(
    membershipsOf(
      user.groups.map(({ id }) => id),
      index,
    ).map((membership) => [membership.id, membership]),
  );
  const access = userAccess(viewer, user);
  return groups.map((group) => {
    const membership = memberships.get(group.id);
    const isMember = !!membership;
    if (!access.edit) return { isMember, reason: access.reason };
    const { members, reason } = groupAccess(viewer, group, index);
    if (!members) return { isMember, reason };
    if (membership?.nested) return { isMember, via: membership.via };
    if (!membership) {
      const check = canAddToGroup(
        viewer,
        group.id,
        { id: user.id, type: 'user' },
        index,
      );
      return check.allowed ? { isMember } : { isMember, reason: check.reason };
    }
    const lockOut = wouldLockOut(
      viewer,
      {
        kind: 'memberships',
        userId: user.id,
        groups: Object.fromEntries(
          [...leaving, group.id].map((id) => [id, false]),
        ),
      },
      index,
    );
    return lockOut.blocked
      ? { isMember, reason: lockOut.reason }
      : { isMember };
  });
}
