import { AUTHENTICATED_USERS, PSEUDO_ROLES, isPseudoRole } from './constants';
import { isInLoop, type GroupIndex } from './groupGraph';
import type { GroupRef, RoleAssignment } from './types';

export { PSEUDO_ROLES, isPseudoRole };

const unique = (values: Iterable<string>) => [...new Set(values)].sort();

/**
 * Splits a user's effective roles into direct and inherited, as far as Plone
 * lets us: it reports effective roles and the groups' roles, not which roles
 * the user holds directly. One entry per effective role (pseudo-roles
 * dropped), sorted by role id. With `direct` (the backend tells), nothing is
 * uncertain.
 */
export function splitRoles(
  effective: readonly string[],
  groups: ReadonlyArray<GroupRef & { roles: readonly string[] }>,
  options: {
    direct?: readonly string[];
    index?: GroupIndex;
    /** Roles known to come from a source Plone doesn't report (plone/plone.restapi#2106). Empty today. */
    unreported?: readonly string[];
    /** The groups' roles weren't loaded (many groups in lists): no split. */
    unresolved?: boolean;
  } = {},
): RoleAssignment[] {
  const { direct, index, unreported = [], unresolved = false } = options;
  const roles = unique(
    [...effective, ...(direct ?? [])].filter((role) => !isPseudoRole(role)),
  );
  if (unresolved) {
    return roles.map((role) => ({
      role,
      direct: false,
      inheritedFrom: [],
      uncertain: true,
      sourceNotReported: false,
    }));
  }
  // `AuthenticatedUsers` never reports its roles (plone/plone.restapi#2106).
  const candidates = groups.filter((group) => group.id !== AUTHENTICATED_USERS);
  return roles.map((role) => {
    let from = candidates.filter((group) => group.roles.includes(role));
    if (index) {
      const own = from.filter(
        (group) => !index[group.id] || index[group.id].ownRoles.includes(role),
      );
      if (own.length) from = own;
    }
    const inheritedFrom = from.map(({ id, title }) => ({ id, title }));
    if (direct) {
      return {
        role,
        direct: direct.includes(role),
        inheritedFrom,
        uncertain: false,
        sourceNotReported: false,
      };
    }
    const notReported = unreported.includes(role) && inheritedFrom.length === 0;
    const isDirect = inheritedFrom.length === 0 && !notReported;
    return {
      role,
      direct: isDirect,
      inheritedFrom,
      uncertain: !isDirect,
      sourceNotReported: notReported,
    };
  });
}

/**
 * The `roles` of a `PATCH @users/{id}` for the intended changes (`role: true`
 * to assign, `false` to remove). plone.restapi 10.3.0 writes `effective -
 * false + true` as direct roles, so a patch with only the intended change
 * would turn every inherited role into a direct one: the inherited ones get
 * `false` too (unless `exact`, when the backend tells the two apart). Returns
 * `{}` when nothing really changes, so no `roles` is sent at all.
 *
 * Accepted risk: a direct duplicate of an inherited role is dropped.
 */
export function rolePatch(
  current: readonly RoleAssignment[],
  intended: Readonly<Record<string, boolean>>,
  exact: boolean,
): Record<string, boolean> {
  if (
    current.some(
      (item) =>
        item.inheritedFrom.length === 0 &&
        item.uncertain &&
        !item.sourceNotReported,
    )
  ) {
    throw new Error(
      'rolePatch needs roles split with their groups: roles are never patched from list data',
    );
  }
  const patch: Record<string, boolean> = {};
  for (const [role, wanted] of Object.entries(intended)) {
    if (isPseudoRole(role)) continue;
    const assignment = current.find((item) => item.role === role);
    if (assignment?.sourceNotReported) continue;
    if (assignment?.uncertain && !exact) continue;
    const isDirect = assignment?.direct ?? false;
    if (wanted && !isDirect) patch[role] = true;
    else if (!wanted && isDirect) patch[role] = false;
  }
  if (Object.keys(patch).length === 0) return {};
  for (const item of current) {
    if (item.role in patch) continue;
    // A role that is direct and also inherited stays direct, unless the user
    // removed it (above): `true` keeps it written as direct.
    if (item.direct && item.inheritedFrom.length > 0) patch[item.role] = true;
    // Without this, Plone would write the inherited-only role as a direct one.
    else if (!exact && item.inheritedFrom.length > 0) patch[item.role] = false;
    // Never saved as a direct role (plone/plone.restapi#2106).
    if (item.sourceNotReported) patch[item.role] = false;
  }
  return patch;
}

/**
 * The own roles to save for a group: the intended ones without the roles of
 * its parent groups, which Plone reports as the group's own but would be
 * saved as its own, and without pseudo-roles. Throws for a group in a loop
 * (own roles can't be told apart) or missing from the index.
 */
export function groupRolesToSave(
  groupId: string,
  intendedOwnRoles: readonly string[],
  index: GroupIndex,
): string[] {
  const group = index[groupId];
  if (!group) throw new Error(`Group ${groupId} isn't in the group index`);
  if (isInLoop(groupId, index)) {
    throw new Error(`Group ${groupId} is in a loop: its own roles are unknown`);
  }
  const inherited = new Set(
    group.parents.flatMap((parent) => index[parent]?.roles ?? []),
  );
  return unique(
    intendedOwnRoles.filter(
      (role) => !isPseudoRole(role) && !inherited.has(role),
    ),
  );
}
