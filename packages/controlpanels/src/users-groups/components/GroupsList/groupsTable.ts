import type { GroupSummary, RoleAssignment } from '../../types';

export type GroupsColumn = 'title' | 'email' | 'members' | 'roles';

export interface GroupsSort {
  column: GroupsColumn;
  direction: 'ascending' | 'descending';
}

export interface GroupRow extends GroupSummary {
  /** What the list calls the group. */
  name: string;
  /** Its roles, its own and its parents'. */
  assignments: RoleAssignment[];
}

const compare = (a: string, b: string) =>
  a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true });

/** The loaded groups, sorted. The one Plone manages is always first, and empty values go last. */
export function arrangeGroups(
  groups: readonly GroupRow[],
  sort: GroupsSort,
  roleTitle: (id: string) => string,
  /** Leaves out the groups without it. */
  role?: string,
): GroupRow[] {
  const text = (group: GroupRow) => {
    switch (sort.column) {
      case 'email':
        return group.email;
      case 'members':
        return String(group.memberCount ?? '');
      case 'roles':
        return group.assignments.map(({ role }) => roleTitle(role)).join(', ');
      default:
        return group.name;
    }
  };
  const sign = sort.direction === 'descending' ? -1 : 1;
  return groups
    .filter(
      ({ assignments }) =>
        !role || assignments.some((assignment) => assignment.role === role),
    )
    .map((group) => ({ group, value: text(group) }))
    .sort(
      (a, b) =>
        Number(b.group.isSpecial) - Number(a.group.isSpecial) ||
        Number(!a.value) - Number(!b.value) ||
        sign * compare(a.value, b.value) ||
        compare(a.group.name, b.group.name),
    )
    .map(({ group }) => group);
}
