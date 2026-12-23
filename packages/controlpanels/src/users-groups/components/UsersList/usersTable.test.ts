import type { UserSummary } from '../../types';
import { arrangeUsers } from './usersTable';

const user = (
  id: string,
  fullname: string,
  extra: Partial<UserSummary> = {},
): UserSummary => ({
  id,
  username: id,
  fullname,
  email: '',
  roles: [],
  rolesResolved: true,
  groups: [],
  ...extra,
});
const role = (id: string) => ({
  role: id,
  direct: true,
  inheritedFrom: [],
  uncertain: false,
  sourceNotReported: false,
});
const roleTitle = (id: string) => ({ Editor: 'Redattore' })[id] ?? id;

describe('arrangeUsers', () => {
  const users = [
    user('zed', '', { email: 'a@example.com' }),
    user('bob', 'bob Bianchi', { roles: [role('Editor')] }),
    user('anna', 'Anna Rossi', {
      email: 'b@example.com',
      roles: [role('Member')],
    }),
  ];
  const ids = (
    options: Omit<Parameters<typeof arrangeUsers>[1], 'roleTitle'>,
  ) => arrangeUsers(users, { ...options, roleTitle }).map(({ id }) => id);

  it('sorts by name ignoring case, with the username when there is none', () => {
    expect(ids({ sort: { column: 'name', direction: 'ascending' } })).toEqual([
      'anna',
      'bob',
      'zed',
    ]);
    expect(ids({ sort: { column: 'name', direction: 'descending' } })).toEqual([
      'zed',
      'bob',
      'anna',
    ]);
  });

  it('keeps the empty values last in both directions', () => {
    expect(ids({ sort: { column: 'email', direction: 'ascending' } })).toEqual([
      'zed',
      'anna',
      'bob',
    ]);
    expect(ids({ sort: { column: 'email', direction: 'descending' } })).toEqual(
      ['anna', 'zed', 'bob'],
    );
  });

  it('sorts roles by the title shown', () => {
    expect(ids({ sort: { column: 'roles', direction: 'ascending' } })).toEqual([
      'anna',
      'bob',
      'zed',
    ]);
  });

  it('filters by role, without changing the list it gets', () => {
    const before = [...users];
    expect(
      ids({ role: 'Editor', sort: { column: 'name', direction: 'ascending' } }),
    ).toEqual(['bob']);
    expect(users).toEqual(before);
  });

  it('puts the new users first', () => {
    expect(
      ids({
        sort: { column: 'name', direction: 'ascending' },
        first: ['zed', 'bob'],
      }),
    ).toEqual(['bob', 'zed', 'anna']);
  });
});
