import type { MockUser } from '../createMockDriver';

const user = (
  id: string,
  fullname: string,
  roles: string[] = ['Member'],
  email = `${id}@example.com`,
): MockUser => ({ id, username: id, fullname, email, roles });

const NAMES = [
  'Alice Verdi',
  'Carlo Neri',
  'Elena Gallo',
  'Franco Riva',
  'Giulia Costa',
  'Hugo Martin',
  'Irene Sala',
  'James Smith',
  'Lucia Fabbri',
  'Marta Conti',
  'Nora Jones',
  'Oscar Lombardi',
  'Paola Greco',
  'Quinn Taylor',
  'Rita Moretti',
  'Sofia Marino',
  'Tommaso Rinaldi',
  'Umberto Serra',
  'Valeria Bruno',
  'Walter Gatti',
  'Zoe Brown',
  'Aldo Ferri',
  'Bianca Villa',
  'Dario Pace',
  'Eva Monti',
  'Fabio Leone',
];

// Hand-written. The cases the screens must handle: a root admin without
// groups, a Manager through a group, a Site Administrator, an inherited role
// (anna), one through two levels of groups (bob), a role that's both direct
// and inherited (dora), a user in 26 groups (paolo), and email logins.
export const users: MockUser[] = [
  user('admin', '', ['Manager'], ''),
  user('marco', 'Marco Bianchi', []),
  user('sara', 'Sara Colombo', ['Site Administrator']),
  user('anna', 'Anna Rossi', ['Reviewer']),
  user('bob', 'Bob Bianchi', []),
  user('dora', 'Dora Esposito', ['Editor']),
  user('paolo', 'Paolo Ferrari', []),
  user('chiara@example.com', 'Chiara Romano', ['Member'], 'chiara@example.com'),
  user(
    'luca.rossi+test@example.com',
    'Luca Rossi',
    ['Member'],
    'luca.rossi+test@example.com',
  ),
  ...NAMES.map((name) => user(name.split(' ')[0].toLowerCase(), name)),
];
