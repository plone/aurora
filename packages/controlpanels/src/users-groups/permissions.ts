import {
  ancestors,
  isInLoop,
  wouldCreateLoop,
  type GroupIndex,
} from './groupGraph';
import { isPseudoRole } from './constants';
import { groupRolesToSave, rolePatch, splitRoles } from './roles';
import type {
  GroupChanges,
  GroupSummary,
  MembershipChanges,
  PrincipalRef,
  RoleAssignment,
  RoleInfo,
  SkipReason,
  UserSummary,
  Viewer,
} from './types';

// These rules decide what the screens offer. Plone enforces the same rules
// itself and answers with an error when something is sent anyway.

/** The roles that open this control panel. */
export const ADMIN_ROLES: readonly string[] = ['Manager', 'Site Administrator'];

/** Why something is unavailable: each has a message in `REASON_MESSAGES`. */
export type AccessReason =
  | 'noAccess'
  | 'managerOnly'
  | 'roleNotHeld'
  | 'protectedUser'
  | 'protectedGroup'
  | 'grantsManager'
  | 'specialGroup'
  | 'rolesNotReported'
  | 'loop'
  | 'unknownGroup'
  | 'uncertainRole'
  | 'sourceNotReported'
  | 'emailNotRemovable'
  | 'self'
  | 'ownAccess'
  | 'lastManager';

/** Whether the viewer is a Manager. */
export function isManager(viewer: Pick<Viewer, 'roles'>): boolean {
  return viewer.roles.includes('Manager');
}

/** Manager or Site Administrator. */
export function canAdminister(viewer: Pick<Viewer, 'roles'>): boolean {
  return ADMIN_ROLES.some((role) => viewer.roles.includes(role));
}

/** The viewer, from the user the app loaded (e.g. `getUser(currentUserId)`). */
export function viewerFrom(
  user: Pick<UserSummary, 'id' | 'roles' | 'groups'>,
): Viewer {
  return {
    id: user.id,
    roles: user.roles.map(({ role }) => role),
    groups: user.groups.map(({ id }) => id),
  };
}

const roleOf = (role: string | RoleAssignment) =>
  typeof role === 'string' ? role : role.role;

function assignable(
  viewer: Viewer,
  roles: readonly RoleInfo[],
  atCreation: boolean,
): Array<RoleInfo & { reason?: AccessReason }> {
  return roles
    .filter((role) => !isPseudoRole(role.id))
    .map((role) => {
      if (!canAdminister(viewer))
        return { ...role, reason: 'noAccess' as const };
      if (isManager(viewer)) return { ...role };
      if (role.id === 'Manager')
        return { ...role, reason: 'managerOnly' as const };
      // `POST @users` refuses roles the creator doesn't hold, but `Member`.
      if (
        atCreation &&
        role.id !== 'Member' &&
        !viewer.roles.includes(role.id)
      ) {
        return { ...role, reason: 'roleNotHeld' as const };
      }
      return { ...role };
    });
}

/** Roles the viewer may give to existing users and to groups. */
export function assignableRoles(
  viewer: Viewer,
  roles: readonly RoleInfo[],
): Array<RoleInfo & { reason?: AccessReason }> {
  return assignable(viewer, roles, false);
}

/** Roles the viewer may give when creating a user (Add user, CSV import): Plone accepts only the roles they hold, plus `Member`. */
export function assignableRolesAtCreation(
  viewer: Viewer,
  roles: readonly RoleInfo[],
): Array<RoleInfo & { reason?: AccessReason }> {
  return assignable(viewer, roles, true);
}

/** Whether the screens may save these group changes. */
export function groupChangesCheck(
  group: Pick<GroupSummary, 'email'>,
  changes: GroupChanges,
):
  | { blocked: false }
  | { blocked: true; field: 'email'; reason: 'emailNotRemovable' } {
  // Remove once plone/plone.restapi#2105 is fixed: Plone ignores an empty
  // email and still answers 204, so the group would keep its email.
  if (
    changes.email !== undefined &&
    changes.email.trim() === '' &&
    group.email
  ) {
    return { blocked: true, field: 'email', reason: 'emailNotRemovable' };
  }
  return { blocked: false };
}

export interface UserAccess {
  edit: boolean;
  credentials: boolean;
  delete: boolean;
  reason?: AccessReason;
}

/** What the viewer may do with a user. */
export function userAccess(
  viewer: Viewer,
  target: { id: string; roles: ReadonlyArray<string | RoleAssignment> },
): UserAccess {
  if (!canAdminister(viewer)) {
    return {
      edit: false,
      credentials: false,
      delete: false,
      reason: 'noAccess',
    };
  }
  if (!isManager(viewer) && target.roles.some((r) => roleOf(r) === 'Manager')) {
    return {
      edit: false,
      credentials: false,
      delete: false,
      reason: 'protectedUser',
    };
  }
  if (target.id === viewer.id) {
    return { edit: true, credentials: true, delete: false, reason: 'self' };
  }
  if (leavesNoManager(viewer, { kind: 'deleteUsers', ids: [target.id] }, {})) {
    return {
      edit: true,
      credentials: true,
      delete: false,
      reason: 'lastManager',
    };
  }
  return { edit: true, credentials: true, delete: true };
}

/**
 * The items of a bulk change the panel leaves out before sending, with why
 * (never decided from Plone's answers). It doesn't cover self-lockout: run
 * `wouldLockOut` for a change of the viewer's own roles.
 */
export function bulkExclusions(
  viewer: Viewer,
  action: 'roles' | 'delete' | 'resetPassword',
  targets: ReadonlyArray<{
    id: string;
    roles: ReadonlyArray<string | RoleAssignment>;
  }>,
): Array<{ id: string; reason: SkipReason }> {
  const skipped: Array<{ id: string; reason: SkipReason }> = [];
  for (const target of targets) {
    if (action === 'delete' && target.id === viewer.id) {
      skipped.push({ id: target.id, reason: 'self' });
      continue;
    }
    const access = userAccess(viewer, target);
    const allowed =
      action === 'delete'
        ? access.delete
        : action === 'roles'
          ? access.edit
          : access.credentials;
    if (!allowed) {
      skipped.push({
        id: target.id,
        reason: access.reason === 'lastManager' ? 'lastManager' : 'protected',
      });
    }
  }
  return skipped;
}

/** Whether `groupId` gives the Manager role, directly or through its parents. `undefined` when the group isn't in the index. */
export function grantsManagerTransitively(
  groupId: string,
  index: GroupIndex,
): boolean | undefined {
  const group = index[groupId];
  // A group's reported roles include its ancestors'.
  return group ? group.roles.includes('Manager') : undefined;
}

export interface GroupAccess {
  properties: boolean;
  roles: boolean;
  members: boolean;
  delete: boolean;
  reason?: AccessReason;
  /** Why `roles` is read-only, when it is (it can differ from `reason`). */
  rolesReason?: AccessReason;
}

/** What the viewer may do with a group. */
export function groupAccess(
  viewer: Viewer,
  group: Pick<GroupSummary, 'id' | 'isSpecial'>,
  index: GroupIndex,
): GroupAccess {
  const none = {
    properties: false,
    roles: false,
    members: false,
    delete: false,
  };
  if (!canAdminister(viewer)) {
    return { ...none, reason: 'noAccess', rolesReason: 'noAccess' };
  }
  if (!index[group.id]) {
    return { ...none, reason: 'unknownGroup', rolesReason: 'unknownGroup' };
  }
  if (group.isSpecial) {
    // Plone never reports the roles of `AuthenticatedUsers`
    // (plone/plone.restapi#2106), so they can't be shown or changed here.
    return { ...none, reason: 'specialGroup', rolesReason: 'rolesNotReported' };
  }
  if (!isManager(viewer) && grantsManagerTransitively(group.id, index)) {
    return {
      properties: true,
      roles: false,
      members: false,
      delete: false,
      reason: 'protectedGroup',
      rolesReason: 'protectedGroup',
    };
  }
  if (isInLoop(group.id, index)) {
    return {
      properties: true,
      roles: false,
      members: true,
      delete: true,
      reason: 'loop',
      rolesReason: 'loop',
    };
  }
  return { properties: true, roles: true, members: true, delete: true };
}

export type AddToGroupCheck =
  { allowed: true } | { allowed: false; reason: AccessReason };

/** Whether the viewer may add a user or group to a group. */
export function canAddToGroup(
  viewer: Viewer,
  groupId: string,
  principal: Pick<PrincipalRef, 'id' | 'type'>,
  index: GroupIndex,
): AddToGroupCheck {
  if (!canAdminister(viewer)) return { allowed: false, reason: 'noAccess' };
  const target = index[groupId];
  if (!target) return { allowed: false, reason: 'unknownGroup' };
  if (target.isSpecial) return { allowed: false, reason: 'specialGroup' };
  if (!isManager(viewer) && grantsManagerTransitively(groupId, index)) {
    return { allowed: false, reason: 'grantsManager' };
  }
  if (principal.type === 'group') {
    if (wouldCreateLoop(groupId, principal.id, index)) {
      return { allowed: false, reason: 'loop' };
    }
    if (index[principal.id]?.isSpecial) {
      return { allowed: false, reason: 'specialGroup' };
    }
  }
  return { allowed: true };
}

export type AccessChange =
  | { kind: 'userRoles'; userId: string; roles: Record<string, boolean> }
  | { kind: 'memberships'; userId: string; groups: MembershipChanges }
  | { kind: 'members'; groupId: string; principals: MembershipChanges }
  | { kind: 'groupRoles'; groupId: string; roles: string[] }
  | { kind: 'deleteUsers'; ids: string[] }
  | { kind: 'deleteGroups'; ids: string[] };

export type LockOutCheck =
  | { blocked: false }
  | { blocked: true; reason: 'self' | 'ownAccess' | 'lastManager' };

/** Whether each of the site's Managers would stop being one. */
function leavesNoManager(
  { siteManagers = [] }: Viewer,
  change: AccessChange,
  index: GroupIndex,
): boolean {
  return (
    siteManagers.length > 0 &&
    siteManagers.every((manager) => losesAccess(manager, change, index).blocked)
  );
}

/** The viewer after a change, as far as `siteManagers` goes: to check the next one before the users are read again. */
export function afterChange(
  viewer: Viewer,
  change: AccessChange,
  index: GroupIndex,
): Viewer {
  if (!viewer.siteManagers) return viewer;
  return {
    ...viewer,
    siteManagers: viewer.siteManagers.filter(
      (manager) => !losesAccess(manager, change, index).blocked,
    ),
  };
}

/**
 * Whether a change would take away the viewer's own access to the control
 * panel, or the site's last Manager. Always blocked, never to confirm.
 */
export function wouldLockOut(
  viewer: Viewer,
  change: AccessChange,
  index: GroupIndex,
): LockOutCheck {
  const own = losesAccess(viewer, change, index);
  if (own.blocked) return own;
  return leavesNoManager(viewer, change, index)
    ? { blocked: true, reason: 'lastManager' }
    : own;
}

/**
 * Whether a change would take someone's admin roles away. Conservative: it assumes the worst
 * about where an admin role comes from, so it may block a change that would
 * have been fine, never the other way round.
 */
function losesAccess(
  viewer: Viewer,
  change: AccessChange,
  index: GroupIndex,
): LockOutCheck {
  if (change.kind === 'deleteUsers' && change.ids.includes(viewer.id)) {
    return { blocked: true, reason: 'self' };
  }
  const held = ADMIN_ROLES.filter((role) => viewer.roles.includes(role));
  // A group of the viewer's that the index doesn't have (stale, still
  // loading, not found): where it gets its roles from is unknown, so the rules
  // fail closed and never allow what they can't check.
  const unknown = viewer.groups.filter((id) => !index[id]);
  const groups = viewer.groups.map((id) => ({
    id,
    title: index[id]?.title ?? id,
    roles: index[id]?.roles ?? [],
  }));
  // Direct roles: not also given by a group (conservative). With unknown
  // groups, an admin role may come from them, so it isn't counted as direct.
  let direct = new Set(
    splitRoles(viewer.roles, groups, { index })
      .filter(
        (item) =>
          item.direct && !(unknown.length > 0 && held.includes(item.role)),
      )
      .map((item) => item.role),
  );
  // An unknown group may give every admin role the viewer holds.
  const ownRoles = new Map(
    viewer.groups.map((id) => [id, index[id] ? index[id].ownRoles : held]),
  );

  const lose = (groupId: string) => {
    if (unknown.length > 0 || !index[groupId]) {
      // An unknown group may be a parent of the one lost (the index only
      // knows the parents it has), so what the viewer still reaches is
      // unknown: nothing is counted.
      ownRoles.clear();
      return;
    }
    const lost = new Set([groupId, ...ancestors(groupId, index)]);
    for (const id of lost) ownRoles.delete(id);
  };

  switch (change.kind) {
    case 'userRoles': {
      if (change.userId !== viewer.id) return { blocked: false };
      if (
        unknown.length > 0 &&
        ADMIN_ROLES.some((role) => change.roles[role] === false)
      ) {
        // Whether the role is direct is unknown.
        return { blocked: true, reason: 'ownAccess' };
      }
      const patch = rolePatch(
        splitRoles(viewer.roles, groups, { index }),
        change.roles,
        false,
      );
      direct = new Set([...direct].filter((role) => patch[role] !== false));
      for (const [role, on] of Object.entries(patch)) {
        if (on) direct.add(role);
      }
      break;
    }
    case 'memberships': {
      if (change.userId !== viewer.id) return { blocked: false };
      for (const [groupId, member] of Object.entries(change.groups)) {
        if (!member) lose(groupId);
      }
      break;
    }
    case 'members': {
      for (const [principal, member] of Object.entries(change.principals)) {
        if (member) continue;
        if (principal === viewer.id || viewer.groups.includes(principal)) {
          lose(change.groupId);
        }
      }
      break;
    }
    case 'deleteGroups': {
      // A group the viewer isn't in gives them nothing, whatever it contains.
      for (const id of change.ids) if (viewer.groups.includes(id)) lose(id);
      break;
    }
    case 'groupRoles': {
      if (!viewer.groups.includes(change.groupId)) return { blocked: false };
      try {
        ownRoles.set(
          change.groupId,
          groupRolesToSave(change.groupId, change.roles, index),
        );
      } catch {
        return { blocked: true, reason: 'ownAccess' };
      }
      break;
    }
    case 'deleteUsers':
      return { blocked: false };
  }

  const remaining = new Set([...direct, ...[...ownRoles.values()].flat()]);
  return held.some((role) => !remaining.has(role))
    ? { blocked: true, reason: 'ownAccess' }
    : { blocked: false };
}
