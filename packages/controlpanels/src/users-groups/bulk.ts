import type { UsersGroupsDriver } from './driver';
import { membershipsOf, type GroupIndex } from './groupGraph';
import {
  afterChange,
  bulkExclusions,
  groupAccess,
  wouldLockOut,
  type AccessChange,
} from './permissions';
import { toFailure } from './failure';
import type {
  BulkResult,
  GroupSummary,
  SkipReason,
  UserSummary,
  Viewer,
} from './types';

/** A change to several users at once, with all it needs to run again. */
export type UsersBulkAction =
  | { kind: 'addToGroup' | 'removeFromGroup'; groupId: string }
  | { kind: 'addRole' | 'removeRole'; role: string }
  | { kind: 'resetPassword' }
  | {
      kind: 'deleteUsers';
      options: { deleteLocalRoles: boolean; deleteMemberAreas: boolean };
    };

export type BulkAction = UsersBulkAction | { kind: 'deleteGroups' };
export type BulkKind = BulkAction['kind'];

/** Whom a bulk change is sent for, and whom the panel leaves out, with why. */
export interface BulkPlan {
  ids: string[];
  skipped: BulkResult['skipped'];
}

function plan<T extends { id: string }>(
  items: readonly T[],
  reasonOf: (item: T) => SkipReason | undefined,
): BulkPlan {
  const result: BulkPlan = { ids: [], skipped: [] };
  for (const item of items) {
    const reason = reasonOf(item);
    if (reason) result.skipped.push({ id: item.id, reason });
    else result.ids.push(item.id);
  }
  return result;
}

/** Plans a change to several users. */
export function planUsers(
  action: UsersBulkAction,
  users: readonly UserSummary[],
  viewer: Viewer,
  index: GroupIndex,
): BulkPlan {
  const { kind } = action;
  const excluded = new Map(
    bulkExclusions(
      viewer,
      kind === 'deleteUsers'
        ? 'delete'
        : kind === 'resetPassword'
          ? 'resetPassword'
          : 'roles',
      users,
    ).map(({ id, reason }) => [id, reason]),
  );
  // Together with the ones before: they may be the last two Managers.
  let current = viewer;
  const lockOut = (change: AccessChange): SkipReason | undefined => {
    const check = wouldLockOut(current, change, index);
    if (check.blocked) return check.reason;
    current = afterChange(current, change, index);
    return undefined;
  };

  return plan(users, (user) => {
    const reason = excluded.get(user.id);
    if (reason) return reason;
    switch (action.kind) {
      case 'deleteUsers':
        return lockOut({ kind: 'deleteUsers', ids: [user.id] });
      case 'resetPassword':
        return user.email ? undefined : 'noEmail';
      case 'addToGroup':
        return user.groups.some(({ id }) => id === action.groupId)
          ? 'unchanged'
          : undefined;
      case 'removeFromGroup': {
        const { groupId } = action;
        const membership = membershipsOf(
          user.groups.map(({ id }) => id),
          index,
        ).find(({ id }) => id === groupId);
        if (!membership) return 'unchanged';
        if (membership.nested) return 'inherited';
        return lockOut({
          kind: 'memberships',
          userId: user.id,
          groups: { [groupId]: false },
        });
      }
      case 'addRole':
        return user.roles.some(({ role }) => role === action.role)
          ? 'unchanged'
          : undefined;
      case 'removeRole': {
        const held = user.roles.find(({ role }) => role === action.role);
        if (!held) return 'unchanged';
        // Unresolved, nothing tells where it comes from: the driver finds out.
        if (user.rolesResolved && !held.direct) return 'inherited';
        return lockOut({
          kind: 'userRoles',
          userId: user.id,
          roles: { [action.role]: false },
        });
      }
    }
  });
}

/** Plans deleting several groups. */
export function planGroupsDeletion(
  groups: readonly GroupSummary[],
  viewer: Viewer,
  index: GroupIndex,
): BulkPlan {
  const ids: string[] = [];
  return plan(groups, (group) => {
    if (!groupAccess(viewer, group, index).delete) return 'protected';
    // Together with the ones before: two groups may give the same access.
    const change = { kind: 'deleteGroups' as const, ids: [...ids, group.id] };
    const check = wouldLockOut(viewer, change, index);
    if (check.blocked) return check.reason;
    ids.push(group.id);
    return undefined;
  });
}

function send(
  driver: UsersGroupsDriver,
  action: BulkAction,
  ids: string[],
): Promise<BulkResult> {
  switch (action.kind) {
    case 'addToGroup':
    case 'removeFromGroup':
      // One change for all of them: it works for everyone, or for nobody.
      return driver
        .changeMembers(
          action.groupId,
          Object.fromEntries(
            ids.map((id) => [id, action.kind === 'addToGroup']),
          ),
        )
        .then(() => ({ succeeded: ids, failed: [], skipped: [] }));
    case 'addRole':
    case 'removeRole':
      return driver.setUsersRoles(ids, {
        [action.role]: action.kind === 'addRole',
      });
    case 'resetPassword':
      if (!driver.resetPasswords) {
        return Promise.reject(new Error('Not available on this site'));
      }
      return driver.resetPasswords(ids);
    case 'deleteUsers':
      return driver.deleteUsers(ids, action.options);
    case 'deleteGroups':
      return driver.deleteGroups(ids);
  }
}

/** Runs a bulk change. It never rejects: a request that fails, fails for all. */
export async function runBulk(
  driver: UsersGroupsDriver,
  action: BulkAction,
  { ids, skipped }: BulkPlan,
): Promise<BulkResult> {
  if (ids.length === 0) return { succeeded: [], failed: [], skipped };
  try {
    return { ...(await send(driver, action, ids)), skipped };
  } catch (error) {
    const { details } = toFailure(error);
    const status = (error as { status?: number })?.status;
    return {
      succeeded: [],
      failed: ids.map((id) => ({ id, status, details })),
      skipped,
    };
  }
}

/** What "Copy error details" copies: no names or ids, also inside Plone's messages. */
export function errorReport(
  kind: BulkKind,
  failed: BulkResult['failed'],
): string {
  const ids = failed
    .map(({ id }) => id)
    .filter(Boolean)
    // An id inside another one goes last.
    .sort((a, b) => b.length - a.length);
  const lines = failed.map(({ status, kind: failure, details }) =>
    [
      `status ${status ?? 'none'}`,
      failure,
      ids.reduce((text, id) => text.replaceAll(id, '[id]'), details),
    ]
      .filter(Boolean)
      .join(' - '),
  );
  const counts = new Map<string, number>();
  for (const line of lines) counts.set(line, (counts.get(line) ?? 0) + 1);
  return [
    `${kind}: ${failed.length} failed`,
    ...[...counts].map(([line, count]) => `${count} x ${line}`),
  ].join('\n');
}
