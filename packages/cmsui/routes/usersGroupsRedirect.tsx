import { redirect, type LoaderFunctionArgs } from 'react-router';
import { usersGroupsHref, type UsersGroupsSection } from '@plone/controlpanels';
import { USERS_GROUPS_PATH } from '../helpers/usersGroupsPath';

const SECTIONS: Record<string, UsersGroupsSection> = {
  users: 'users',
  groups: 'groups',
  usergroupmembership: 'memberships',
};

/**
 * Volto has three control panels for this: `users[/:id]`, `groups[/:id]` and
 * `usergroupmembership`. Their URLs, below `/@@controlpanel` here, redirect to
 * the matching section of `/@@controlpanel/users-groups`.
 */
export function loader({ params, request }: LoaderFunctionArgs) {
  const panel = new URL(request.url).pathname.split('/')[2];
  return redirect(
    usersGroupsHref(USERS_GROUPS_PATH, SECTIONS[panel] ?? 'users', params.id),
    301,
  );
}
