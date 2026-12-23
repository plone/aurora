import type { UserSummary } from '../../types';

export type UsersColumn = 'name' | 'email' | 'groups' | 'roles';

export interface UsersSort {
  column: UsersColumn;
  direction: 'ascending' | 'descending';
}

/** What the list calls a user: the full name, or the username without one. */
export const userTitle = (user: Pick<UserSummary, 'fullname' | 'username'>) =>
  user.fullname || user.username;

const compare = (a: string, b: string) =>
  // Empty values go last.
  Number(!a) - Number(!b) ||
  a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true });

/**
 * The loaded users with a role, sorted. plone.restapi neither sorts nor
 * filters by role, so this only covers what's loaded.
 */
export function arrangeUsers(
  users: readonly UserSummary[],
  {
    role,
    sort,
    roleTitle,
    first = [],
  }: {
    role?: string;
    sort: UsersSort;
    roleTitle: (id: string) => string;
    /** The users to put before the others. */
    first?: readonly string[];
  },
): UserSummary[] {
  const text = (user: UserSummary): string => {
    switch (sort.column) {
      case 'email':
        return user.email;
      case 'groups':
        return user.groups.map((group) => group.title).join(', ');
      case 'roles':
        return user.roles.map((item) => roleTitle(item.role)).join(', ');
      default:
        return userTitle(user);
    }
  };
  const sign = sort.direction === 'descending' ? -1 : 1;
  return users
    .filter((user) => !role || user.roles.some((item) => item.role === role))
    .map((user) => ({ user, value: text(user) }))
    .sort(
      (a, b) =>
        Number(first.includes(b.user.id)) - Number(first.includes(a.user.id)) ||
        Number(!a.value) - Number(!b.value) ||
        sign * compare(a.value, b.value) ||
        compare(userTitle(a.user), userTitle(b.user)),
    )
    .map(({ user }) => user);
}
