import { arrangeGroups, type GroupRow } from './groupsTable';

const row = (id: string, roles: string[], isSpecial = false): GroupRow => ({
  id,
  title: id,
  name: id,
  description: '',
  email: '',
  roles,
  memberCount: 0,
  isSpecial,
  assignments: roles.map((role) => ({
    role,
    direct: true,
    inheritedFrom: [],
    uncertain: false,
    sourceNotReported: false,
  })),
});
const groups = [
  row('press', ['Editor']),
  row('interns', []),
  row('Everyone', [], true),
  row('admins', ['Manager', 'Editor']),
];
const arrange = (
  direction: 'ascending' | 'descending',
  role?: string,
): string[] =>
  arrangeGroups(groups, { column: 'title', direction }, (id) => id, role).map(
    ({ id }) => id,
  );

describe('arrangeGroups', () => {
  it('keeps the one Plone manages first', () => {
    expect(arrange('ascending')).toEqual([
      'Everyone',
      'admins',
      'interns',
      'press',
    ]);
    expect(arrange('descending')[0]).toBe('Everyone');
  });

  it('leaves out the groups without a role', () => {
    expect(arrange('ascending', 'Editor')).toEqual(['admins', 'press']);
  });
});
