import { defineMessages, type Message } from '../provider/messages';
import type { AccessReason } from './permissions';
import type { BulkFailure, SkipReason } from './types';

export const messages = defineMessages({
  panelTitle: {
    id: 'controlpanels.usersGroups.panel.title',
    defaultMessage: 'Users and groups',
  },
  panelDescription: {
    id: 'controlpanels.usersGroups.panel.description',
    defaultMessage: 'Who can use the site, and what they can do.',
  },
  panelSettings: {
    id: 'controlpanels.usersGroups.panel.settings',
    defaultMessage: 'Settings',
  },
  panelSections: {
    id: 'controlpanels.usersGroups.panel.sections',
    defaultMessage: 'Sections',
  },
  sectionUsers: {
    id: 'controlpanels.usersGroups.section.users',
    defaultMessage: 'Users',
  },
  sectionGroups: {
    id: 'controlpanels.usersGroups.section.groups',
    defaultMessage: 'Groups',
  },
  sectionMemberships: {
    id: 'controlpanels.usersGroups.section.memberships',
    defaultMessage: 'Memberships',
  },
  usersSearch: {
    id: 'controlpanels.usersGroups.users.search',
    defaultMessage: 'Search by name, username or email',
  },
  usersFilterGroup: {
    id: 'controlpanels.usersGroups.users.filterGroup',
    defaultMessage: 'Group',
  },
  usersAllGroups: {
    id: 'controlpanels.usersGroups.users.allGroups',
    defaultMessage: 'All groups',
  },
  usersFilterRole: {
    id: 'controlpanels.usersGroups.users.filterRole',
    defaultMessage: 'Role',
  },
  usersAllRoles: {
    id: 'controlpanels.usersGroups.users.allRoles',
    defaultMessage: 'All roles',
  },
  usersColumnName: {
    id: 'controlpanels.usersGroups.users.columnName',
    defaultMessage: 'Name',
  },
  usersColumnEmail: {
    id: 'controlpanels.usersGroups.users.columnEmail',
    defaultMessage: 'Email',
  },
  usersColumnGroups: {
    id: 'controlpanels.usersGroups.users.columnGroups',
    defaultMessage: 'Groups',
  },
  usersColumnRoles: {
    id: 'controlpanels.usersGroups.users.columnRoles',
    defaultMessage: 'Roles',
  },
  usersMoreGroups: {
    id: 'controlpanels.usersGroups.users.moreGroups',
    defaultMessage: '+{{number}} more',
  },
  usersLoading: {
    id: 'controlpanels.usersGroups.users.loading',
    defaultMessage: 'Loading users…',
  },
  usersLoadError: {
    id: 'controlpanels.usersGroups.users.loadError',
    defaultMessage: "The users couldn't be loaded.",
  },
  usersRetry: {
    id: 'controlpanels.usersGroups.users.retry',
    defaultMessage: 'Try again',
  },
  usersSearchFirst: {
    id: 'controlpanels.usersGroups.users.searchFirst',
    defaultMessage: 'Search to list users',
  },
  usersSearchFirstHint: {
    id: 'controlpanels.usersGroups.users.searchFirstHint',
    defaultMessage:
      'This site has many users, so they are only listed after a search.',
  },
  usersNoMatches: {
    id: 'controlpanels.usersGroups.users.noMatches',
    defaultMessage: 'No users match.',
  },
  usersClear: {
    id: 'controlpanels.usersGroups.users.clear',
    defaultMessage: 'Clear search and filters',
  },
  usersShown: {
    id: 'controlpanels.usersGroups.users.shown',
    defaultMessage: 'Users shown: {{number}}',
  },
  usersMayHaveMore: {
    id: 'controlpanels.usersGroups.users.mayHaveMore',
    defaultMessage:
      'There are more users. Sorting and the role filter only cover the ones loaded.',
  },
  usersLoadMore: {
    id: 'controlpanels.usersGroups.users.loadMore',
    defaultMessage: 'Load more',
  },
  usersRolesUnresolved: {
    id: 'controlpanels.usersGroups.users.rolesUnresolved',
    defaultMessage:
      "This site has many groups, so this list doesn't tell which roles come from a group.",
  },
  roleInheritedFrom: {
    id: 'controlpanels.usersGroups.roleBadge.inheritedFrom',
    defaultMessage: 'Inherited from {{groups}}',
  },
  roleSourceNotReported: {
    id: 'controlpanels.usersGroups.roleBadge.sourceNotReported',
    defaultMessage: 'Inherited, source not reported',
  },

  roleManager: {
    id: 'controlpanels.usersGroups.role.manager',
    defaultMessage: 'Manager',
  },
  roleSiteAdministrator: {
    id: 'controlpanels.usersGroups.role.siteAdministrator',
    defaultMessage: 'Site Administrator',
  },
  roleEditor: {
    id: 'controlpanels.usersGroups.role.editor',
    defaultMessage: 'Editor',
  },
  roleContributor: {
    id: 'controlpanels.usersGroups.role.contributor',
    defaultMessage: 'Contributor',
  },
  roleReviewer: {
    id: 'controlpanels.usersGroups.role.reviewer',
    defaultMessage: 'Reviewer',
  },
  roleReader: {
    id: 'controlpanels.usersGroups.role.reader',
    defaultMessage: 'Reader',
  },
  roleMember: {
    id: 'controlpanels.usersGroups.role.member',
    defaultMessage: 'Member',
  },

  reasonNoAccess: {
    id: 'controlpanels.usersGroups.reason.noAccess',
    defaultMessage: 'You need the Manager or Site Administrator role.',
  },
  reasonManagerOnly: {
    id: 'controlpanels.usersGroups.reason.managerOnly',
    defaultMessage: 'Only Managers can assign the Manager role.',
  },
  reasonRoleNotHeld: {
    id: 'controlpanels.usersGroups.reason.roleNotHeld',
    defaultMessage:
      'When adding a user, you can only give roles you have yourself.',
  },
  reasonSourceNotReported: {
    id: 'controlpanels.usersGroups.reason.sourceNotReported',
    defaultMessage:
      "Inherited, but Plone doesn't report where from, so it can't be changed here.",
  },
  reasonEmailNotRemovable: {
    id: 'controlpanels.usersGroups.reason.emailNotRemovable',
    defaultMessage: "The email can't be removed yet, only changed.",
  },
  reasonProtectedUser: {
    id: 'controlpanels.usersGroups.reason.protectedUser',
    defaultMessage: 'This user is a Manager. Only Managers can change them.',
  },
  reasonProtectedGroup: {
    id: 'controlpanels.usersGroups.reason.protectedGroup',
    defaultMessage:
      'This group gives the Manager role. Only Managers can change it.',
  },
  reasonGrantsManager: {
    id: 'controlpanels.usersGroups.reason.grantsManager',
    defaultMessage:
      'This group gives the Manager role. Only Managers can add members to it.',
  },
  reasonSpecialGroup: {
    id: 'controlpanels.usersGroups.reason.specialGroup',
    defaultMessage: 'Plone manages this group: every logged-in user is in it.',
  },
  reasonRolesNotReported: {
    id: 'controlpanels.usersGroups.reason.rolesNotReported',
    defaultMessage:
      "Plone doesn't report the roles of this group, so they can't be changed here.",
  },
  reasonLoop: {
    id: 'controlpanels.usersGroups.reason.loop',
    defaultMessage: 'This would put the group inside itself.',
  },
  reasonUnknownGroup: {
    id: 'controlpanels.usersGroups.reason.unknownGroup',
    defaultMessage: "This group's details aren't loaded yet.",
  },
  reasonUncertainRole: {
    id: 'controlpanels.usersGroups.reason.uncertainRole',
    defaultMessage:
      "Inherited from a group, and maybe also assigned directly. It can't be changed here until Plone tells the two apart.",
  },
  reasonSelf: {
    id: 'controlpanels.usersGroups.reason.self',
    defaultMessage: "You can't delete yourself.",
  },
  reasonOwnAccess: {
    id: 'controlpanels.usersGroups.reason.ownAccess',
    defaultMessage: 'This would remove your own access to this control panel.',
  },

  failureBadRequest: {
    id: 'controlpanels.usersGroups.failure.badRequest',
    defaultMessage: 'Plone refused the change.',
  },
  failureUnauthorized: {
    id: 'controlpanels.usersGroups.failure.unauthorized',
    defaultMessage: 'Your session has expired. Log in again and retry.',
  },
  failureForbidden: {
    id: 'controlpanels.usersGroups.failure.forbidden',
    defaultMessage: "You don't have permission to do this.",
  },
  failureNotFound: {
    id: 'controlpanels.usersGroups.failure.notFound',
    defaultMessage: 'Not found: it may have been deleted.',
  },
  failureConflict: {
    id: 'controlpanels.usersGroups.failure.conflict',
    defaultMessage: 'Someone else changed it at the same time. Retry.',
  },
  failureOther: {
    id: 'controlpanels.usersGroups.failure.other',
    defaultMessage: "The change couldn't be made.",
  },
  failureServer: {
    id: 'controlpanels.usersGroups.failure.server',
    defaultMessage: 'The site had a problem. Retry later.',
  },
  failureNetwork: {
    id: 'controlpanels.usersGroups.failure.network',
    defaultMessage:
      "The site couldn't be reached. Check the connection and retry.",
  },

  failureNotApplied: {
    id: 'controlpanels.usersGroups.failure.notApplied',
    defaultMessage: "Plone answered OK but didn't apply the change.",
  },
  failurePartiallyCleared: {
    id: 'controlpanels.usersGroups.failure.partiallyCleared',
    defaultMessage:
      "Some of its roles or groups were removed, but the user wasn't deleted. Try again.",
  },
  warningNotReread: {
    id: 'controlpanels.usersGroups.warning.notReread',
    defaultMessage:
      "The user was created, but couldn't be read again. Reload to see them.",
  },

  skipProtected: {
    id: 'controlpanels.usersGroups.skip.protected',
    defaultMessage: 'Skipped: only Managers can change it.',
  },
  skipSelf: {
    id: 'controlpanels.usersGroups.skip.self',
    defaultMessage: "Skipped: it's you.",
  },
});

/** Why something is unavailable, by `AccessReason`. */
export const REASON_MESSAGES: Record<AccessReason, Message> = {
  noAccess: messages.reasonNoAccess,
  managerOnly: messages.reasonManagerOnly,
  roleNotHeld: messages.reasonRoleNotHeld,
  protectedUser: messages.reasonProtectedUser,
  protectedGroup: messages.reasonProtectedGroup,
  grantsManager: messages.reasonGrantsManager,
  specialGroup: messages.reasonSpecialGroup,
  rolesNotReported: messages.reasonRolesNotReported,
  loop: messages.reasonLoop,
  unknownGroup: messages.reasonUnknownGroup,
  uncertainRole: messages.reasonUncertainRole,
  sourceNotReported: messages.reasonSourceNotReported,
  emailNotRemovable: messages.reasonEmailNotRemovable,
  self: messages.reasonSelf,
  ownAccess: messages.reasonOwnAccess,
};

/** Why the panel left an item out of a bulk change. */
export const SKIP_REASON_MESSAGES: Record<SkipReason, Message> = {
  protected: messages.skipProtected,
  self: messages.skipSelf,
};

const ROLE_MESSAGES: Record<string, Message> = {
  Manager: messages.roleManager,
  'Site Administrator': messages.roleSiteAdministrator,
  Editor: messages.roleEditor,
  Contributor: messages.roleContributor,
  Reviewer: messages.roleReviewer,
  Reader: messages.roleReader,
  Member: messages.roleMember,
};

/** The message of a core role, or `undefined`: then the screens show the title the backend gives. */
export function roleMessage(roleId: string): Message | undefined {
  return Object.prototype.hasOwnProperty.call(ROLE_MESSAGES, roleId)
    ? ROLE_MESSAGES[roleId]
    : undefined;
}

/**
 * The panel's own text for a failed change, chosen by the status only. Plone's
 * message is shown as details, never as the main text.
 */
export function failureMessage(
  status?: number,
  kind?: BulkFailure['kind'],
): Message {
  if (kind === 'notApplied') return messages.failureNotApplied;
  if (kind === 'partiallyCleared') return messages.failurePartiallyCleared;
  if (status === undefined) return messages.failureNetwork;
  if (status === 400) return messages.failureBadRequest;
  if (status === 401) return messages.failureUnauthorized;
  if (status === 403) return messages.failureForbidden;
  if (status === 404) return messages.failureNotFound;
  if (status === 409) return messages.failureConflict;
  if (status >= 500) return messages.failureServer;
  return messages.failureOther;
}
