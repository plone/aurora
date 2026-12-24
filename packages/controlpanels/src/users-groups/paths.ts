/** The sections of the users and groups control panel. */
export type UsersGroupsSection = 'users' | 'groups' | 'memberships';

export const USERS_GROUPS_SECTIONS: readonly UsersGroupsSection[] = [
  'users',
  'groups',
  'memberships',
];

/**
 * Where the users and groups control panel lives in Volto, and the screens'
 * default `basePath`. Aurora has it at `/@@controlpanel/users-groups`.
 */
export const USERS_GROUPS_BASE_PATH = '/controlpanel/users-groups';

/** Whether `value` is the id of a section. */
export function isUsersGroupsSection(
  value: unknown,
): value is UsersGroupsSection {
  return (
    typeof value === 'string' &&
    (USERS_GROUPS_SECTIONS as readonly string[]).includes(value)
  );
}

/** The URL of a section, or of a user's or group's sheet. */
export function usersGroupsHref(
  basePath: string,
  section: UsersGroupsSection,
  id?: string,
): string {
  const base = basePath.replace(/\/+$/, '');
  return id === undefined
    ? `${base}/${section}`
    : `${base}/${section}/${encodeURIComponent(id)}`;
}

/** Volto's users and groups settings form, the panel's default "Settings" link. */
export const USERS_GROUPS_SETTINGS_PATH = '/controlpanel/usergroup';

/**
 * The sections that have a screen. Apps redirect the others to `users`, with
 * a temporary redirect, until theirs is there.
 */
export const USERS_GROUPS_AVAILABLE_SECTIONS: readonly UsersGroupsSection[] = [
  'users',
  'groups',
];
