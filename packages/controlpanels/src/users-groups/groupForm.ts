import { ancestors, isInLoop, type GroupIndex } from './groupGraph';
import { isPseudoRole } from './constants';
import { messages } from './messages';
import type { Translate } from '../provider/messages';
import { assignableRoles, wouldLockOut } from './permissions';
import type { GroupSummary, RoleAssignment, RoleInfo, Viewer } from './types';
import type { RoleOption } from './userForm';

/** What the screens call a group. Plone's own name for "everyone" says little. */
export const groupTitle = (
  group: Pick<GroupSummary, 'id' | 'title' | 'isSpecial'>,
  t: Translate,
) => (group.isSpecial ? t(messages.groupsLoggedIn) : group.title || group.id);

/** The groups that contain this one and hold the role themselves. */
const sourcesOf = (groupId: string, role: string, index: GroupIndex) =>
  [...ancestors(groupId, index)]
    .filter((id) => id !== groupId && index[id]?.ownRoles.includes(role))
    .map((id) => ({ id, title: index[id].title }))
    .sort((a, b) => a.title.localeCompare(b.title));

/** The group's roles, told apart into its own and its parents'. */
export function groupRoleAssignments(
  groupId: string,
  index: GroupIndex,
): RoleAssignment[] {
  const group = index[groupId];
  if (!group) return [];
  return group.roles.map((role) => {
    const direct = group.ownRoles.includes(role);
    return {
      role,
      direct,
      inheritedFrom: direct ? [] : sourcesOf(groupId, role, index),
      uncertain: !direct,
      sourceNotReported: false,
    };
  });
}

/** The group's own roles, with the changes not saved yet. */
export function intendedRoles(
  groupId: string,
  edits: Record<string, boolean>,
  index: GroupIndex,
): string[] {
  const roles = new Set(index[groupId]?.ownRoles);
  for (const [role, isOn] of Object.entries(edits)) {
    if (isOn) roles.add(role);
    else roles.delete(role);
  }
  return [...roles];
}

/** One option per role for the group's form, or for a new group without `groupId`. */
export function groupRoleOptions({
  groupId,
  roles,
  edits,
  viewer,
  index,
}: {
  groupId?: string;
  roles: readonly RoleInfo[];
  edits: Record<string, boolean>;
  viewer: Viewer;
  index: GroupIndex;
}): RoleOption[] {
  const group = groupId === undefined ? undefined : index[groupId];
  const known = new Set(roles.map(({ id }) => id));
  // A role the site no longer offers can still be taken away.
  const retired = (group?.roles ?? [])
    .filter((id) => !known.has(id) && !isPseudoRole(id))
    .map((id) => ({ id, title: id }));
  return assignableRoles(viewer, [...roles, ...retired]).map(
    ({ id, reason }): RoleOption => {
      const isOwn = !!group?.ownRoles.includes(id);
      if (group && !isOwn && group.roles.includes(id)) {
        return {
          id,
          isSelected: true,
          isDisabled: true,
          reason: 'uncertainRole',
          inheritedFrom: sourcesOf(group.id, id, index),
          sourceNotReported: false,
        };
      }
      const isSelected = edits[id] ?? isOwn;
      const lockOut =
        group && isSelected && !isInLoop(group.id, index)
          ? wouldLockOut(
              viewer,
              {
                kind: 'groupRoles',
                groupId: group.id,
                roles: intendedRoles(
                  group.id,
                  { ...edits, [id]: false },
                  index,
                ),
              },
              index,
            )
          : undefined;
      const why = reason ?? (lockOut?.blocked ? lockOut.reason : undefined);
      return {
        id,
        isSelected,
        isDisabled: !!why,
        reason: why,
        inheritedFrom: [],
        sourceNotReported: false,
      };
    },
  );
}
