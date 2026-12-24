import type { MockGroup } from '../createMockDriver';

const project = (n: number): MockGroup => {
  const id = `Project ${String(n).padStart(2, '0')}`;
  return { id, title: id, description: '', email: '', roles: [], members: [] };
};

// Hand-written: the four default groups of a Plone site, a three-level
// chain (Newsroom < Press office < Editors, Plone reports Editors' roles on
// all three) and 26 projects, to have a user with more than one page of
// groups.
export const groups: MockGroup[] = [
  {
    id: 'Administrators',
    title: 'Administrators',
    description: '',
    email: '',
    roles: ['Manager'],
    members: ['marco'],
  },
  {
    id: 'Site Administrators',
    title: 'Site Administrators',
    description: '',
    email: '',
    roles: ['Site Administrator'],
    members: [],
  },
  {
    id: 'Reviewers',
    title: 'Reviewers',
    description: '',
    email: '',
    roles: ['Reviewer'],
    members: ['Review helpers'],
  },
  {
    id: 'AuthenticatedUsers',
    title: 'AuthenticatedUsers',
    description: '',
    email: '',
    roles: [],
    members: [],
  },
  {
    id: 'Editors',
    title: 'Editors',
    description: 'Edit content',
    email: 'editors@example.com',
    roles: ['Editor'],
    members: ['anna', 'dora', 'Press office'],
  },
  {
    id: 'Press office',
    title: 'Press office',
    description: 'Press releases and news',
    email: '',
    roles: [],
    members: ['Newsroom'],
  },
  {
    id: 'Review helpers',
    title: 'Review helpers',
    description: '',
    email: '',
    roles: [],
    members: [],
  },
  {
    id: 'Newsroom',
    title: 'Newsroom',
    description: '',
    email: '',
    roles: ['Contributor'],
    members: ['bob'],
  },
  ...Array.from({ length: 26 }, (_, i) => ({
    ...project(i + 1),
    members: ['paolo'],
  })),
];
