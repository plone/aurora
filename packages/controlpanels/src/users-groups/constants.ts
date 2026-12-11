/** Groups Plone manages itself. */
export const AUTHENTICATED_USERS = 'AuthenticatedUsers';

/** Roles Plone computes for every request: never assigned, never shown. */
export const PSEUDO_ROLES: readonly string[] = [
  'Anonymous',
  'Authenticated',
  'Owner',
];

/** Whether `role` is one of `PSEUDO_ROLES`. */
export function isPseudoRole(role: string): boolean {
  return PSEUDO_ROLES.includes(role);
}
