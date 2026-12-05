import { describe, expect, it } from 'vitest';
import {
  USERS_GROUPS_BASE_PATH,
  isUsersGroupsSection,
  usersGroupsHref,
} from './paths';

describe('usersGroupsHref', () => {
  it('builds the URL of each section', () => {
    expect(usersGroupsHref(USERS_GROUPS_BASE_PATH, 'users')).toBe(
      '/controlpanel/users-groups/users',
    );
    expect(usersGroupsHref('/@@controlpanel/users-groups', 'groups')).toBe(
      '/@@controlpanel/users-groups/groups',
    );
    expect(usersGroupsHref('/x', 'memberships')).toBe('/x/memberships');
  });

  it('encodes the id of a user or group', () => {
    expect(usersGroupsHref('/x', 'users', 'chiara@example.com')).toBe(
      '/x/users/chiara%40example.com',
    );
    expect(usersGroupsHref('/x', 'users', 'luca.rossi+test@example.com')).toBe(
      '/x/users/luca.rossi%2Btest%40example.com',
    );
    expect(usersGroupsHref('/x', 'groups', 'Site Administrators')).toBe(
      '/x/groups/Site%20Administrators',
    );
  });

  it('removes the trailing slash of the base path', () => {
    expect(usersGroupsHref('/x/', 'users', 'anna')).toBe('/x/users/anna');
  });
});

describe('isUsersGroupsSection', () => {
  it('knows the sections', () => {
    expect(isUsersGroupsSection('users')).toBe(true);
    expect(isUsersGroupsSection('memberships')).toBe(true);
    expect(isUsersGroupsSection('roles')).toBe(false);
    expect(isUsersGroupsSection(undefined)).toBe(false);
  });
});
