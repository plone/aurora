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
  usersColumnActions: {
    id: 'controlpanels.usersGroups.users.columnActions',
    defaultMessage: 'Actions',
  },
  usersActionsFor: {
    id: 'controlpanels.usersGroups.users.actionsFor',
    defaultMessage: 'Actions for {{name}}',
  },
  usersEdit: {
    id: 'controlpanels.usersGroups.users.edit',
    defaultMessage: 'Edit',
  },
  userAdd: {
    id: 'controlpanels.usersGroups.user.add',
    defaultMessage: 'Add user',
  },
  userLoading: {
    id: 'controlpanels.usersGroups.user.loading',
    defaultMessage: 'Loading the user…',
  },
  userLoadError: {
    id: 'controlpanels.usersGroups.user.loadError',
    defaultMessage: "The user couldn't be loaded.",
  },
  userProfile: {
    id: 'controlpanels.usersGroups.user.profile',
    defaultMessage: 'Profile',
  },
  userUsername: {
    id: 'controlpanels.usersGroups.user.username',
    defaultMessage: 'Username',
  },
  userUsernameHelp: {
    id: 'controlpanels.usersGroups.user.usernameHelp',
    defaultMessage: "It can't be changed later.",
  },
  userEmail: {
    id: 'controlpanels.usersGroups.user.email',
    defaultMessage: 'Email',
  },
  userFullname: {
    id: 'controlpanels.usersGroups.user.fullname',
    defaultMessage: 'Full name',
  },
  userRequired: {
    id: 'controlpanels.usersGroups.user.required',
    defaultMessage: 'This field is required.',
  },
  userUnsupportedFields: {
    id: 'controlpanels.usersGroups.user.unsupportedFields',
    defaultMessage: "These fields can't be edited here yet: {{fields}}.",
  },
  userRoles: {
    id: 'controlpanels.usersGroups.user.roles',
    defaultMessage: 'Roles',
  },
  userGroups: {
    id: 'controlpanels.usersGroups.user.groups',
    defaultMessage: 'Groups',
  },
  userNoGroups: {
    id: 'controlpanels.usersGroups.user.noGroups',
    defaultMessage: 'Not in any group.',
  },
  userThroughGroups: {
    id: 'controlpanels.usersGroups.user.throughGroups',
    defaultMessage: 'Through {{groups}}',
  },
  userGroupAdd: {
    id: 'controlpanels.usersGroups.user.groupAdd',
    defaultMessage: 'Add to a group',
  },
  userGroupSearch: {
    id: 'controlpanels.usersGroups.user.groupSearch',
    defaultMessage: 'Search groups',
  },
  userGroupsLimited: {
    id: 'controlpanels.usersGroups.user.groupsLimited',
    defaultMessage:
      'Only the first {{number}} groups are listed. Type to find others.',
  },
  userGroupRemove: {
    id: 'controlpanels.usersGroups.user.groupRemove',
    defaultMessage: 'Remove',
  },
  userGroupRemoveNamed: {
    id: 'controlpanels.usersGroups.user.groupRemoveNamed',
    defaultMessage: 'Remove from {{group}}',
  },
  userGroupUndo: {
    id: 'controlpanels.usersGroups.user.groupUndo',
    defaultMessage: 'Undo',
  },
  userGroupUndoNamed: {
    id: 'controlpanels.usersGroups.user.groupUndoNamed',
    defaultMessage: 'Undo the change to {{group}}',
  },
  userGroupToAdd: {
    id: 'controlpanels.usersGroups.user.groupToAdd',
    defaultMessage: 'Added when you save',
  },
  userGroupToRemove: {
    id: 'controlpanels.usersGroups.user.groupToRemove',
    defaultMessage: 'Removed when you save',
  },
  userPassword: {
    id: 'controlpanels.usersGroups.user.password',
    defaultMessage: 'Password',
  },
  userPasswordHelp: {
    id: 'controlpanels.usersGroups.user.passwordHelp',
    defaultMessage: 'Sends an email with a link to choose a new password.',
  },
  userPasswordNoEmail: {
    id: 'controlpanels.usersGroups.user.passwordNoEmail',
    defaultMessage: 'This user has no email address to send a link to.',
  },
  userPasswordSend: {
    id: 'controlpanels.usersGroups.user.passwordSend',
    defaultMessage: 'Send a password reset link',
  },
  userPasswordSent: {
    id: 'controlpanels.usersGroups.user.passwordSent',
    defaultMessage: 'Password reset link sent to {{name}}',
  },
  userPasswordError: {
    id: 'controlpanels.usersGroups.user.passwordError',
    defaultMessage: "The link couldn't be sent to {{name}}",
  },
  userDangerZone: {
    id: 'controlpanels.usersGroups.user.dangerZone',
    defaultMessage: 'Danger zone',
  },
  userDelete: {
    id: 'controlpanels.usersGroups.user.delete',
    defaultMessage: 'Delete user',
  },
  userDeleteTitle: {
    id: 'controlpanels.usersGroups.user.deleteTitle',
    defaultMessage: 'Delete {{name}}?',
  },
  userDeleteExplanation: {
    id: 'controlpanels.usersGroups.user.deleteExplanation',
    defaultMessage: "The user can't log in anymore. This can't be undone.",
  },
  userDeleteLocalRoles: {
    id: 'controlpanels.usersGroups.user.deleteLocalRoles',
    defaultMessage: 'Also remove local roles',
  },
  userDeleteLocalRolesHelp: {
    id: 'controlpanels.usersGroups.user.deleteLocalRolesHelp',
    defaultMessage:
      'Otherwise, a future user with the same username gets them back.',
  },
  userDeleteFolder: {
    id: 'controlpanels.usersGroups.user.deleteFolder',
    defaultMessage: 'Also delete their personal folder and its content',
  },
  userDeleted: {
    id: 'controlpanels.usersGroups.user.deleted',
    defaultMessage: '{{name}} deleted',
  },
  userDeleteError: {
    id: 'controlpanels.usersGroups.user.deleteError',
    defaultMessage: "{{name}} couldn't be deleted",
  },
  userSaved: {
    id: 'controlpanels.usersGroups.user.saved',
    defaultMessage: '{{name}} saved',
  },
  userSaveErrorProfile: {
    id: 'controlpanels.usersGroups.user.saveErrorProfile',
    defaultMessage: "The profile and roles couldn't be saved.",
  },
  userSaveErrorGroups: {
    id: 'controlpanels.usersGroups.user.saveErrorGroups',
    defaultMessage: "Some groups couldn't be changed: {{groups}}.",
  },
  userClose: {
    id: 'controlpanels.usersGroups.user.close',
    defaultMessage: 'Close',
  },
  userSave: {
    id: 'controlpanels.usersGroups.user.save',
    defaultMessage: 'Save',
  },
  userDiscard: {
    id: 'controlpanels.usersGroups.user.discard',
    defaultMessage: 'Discard',
  },
  userCancel: {
    id: 'controlpanels.usersGroups.user.cancel',
    defaultMessage: 'Cancel',
  },
  userUnsaved: {
    id: 'controlpanels.usersGroups.user.unsaved',
    defaultMessage: 'Unsaved changes: {{sections}}',
  },
  userLeaveTitle: {
    id: 'controlpanels.usersGroups.user.leaveTitle',
    defaultMessage: 'Leave without saving?',
  },
  userLeaveDescription: {
    id: 'controlpanels.usersGroups.user.leaveDescription',
    defaultMessage: 'Your changes to {{name}} will be lost: {{sections}}.',
  },
  userKeepEditing: {
    id: 'controlpanels.usersGroups.user.keepEditing',
    defaultMessage: 'Keep editing',
  },
  userDiscardChanges: {
    id: 'controlpanels.usersGroups.user.discardChanges',
    defaultMessage: 'Discard changes',
  },
  userAccount: {
    id: 'controlpanels.usersGroups.user.account',
    defaultMessage: 'Account',
  },
  userMoreFields: {
    id: 'controlpanels.usersGroups.user.moreFields',
    defaultMessage: 'More profile fields',
  },
  userPasswordLink: {
    id: 'controlpanels.usersGroups.user.passwordLink',
    defaultMessage: 'Send a link',
  },
  userPasswordLinkHelp: {
    id: 'controlpanels.usersGroups.user.passwordLinkHelp',
    defaultMessage: 'They get an email with a link to choose their password.',
  },
  userPasswordNow: {
    id: 'controlpanels.usersGroups.user.passwordNow',
    defaultMessage: 'Set the password now',
  },
  userCreate: {
    id: 'controlpanels.usersGroups.user.create',
    defaultMessage: 'Add',
  },
  userCreated: {
    id: 'controlpanels.usersGroups.user.created',
    defaultMessage: '{{name}} added',
  },
  userCreateError: {
    id: 'controlpanels.usersGroups.user.createError',
    defaultMessage: "The user couldn't be added.",
  },
  userCreatedGroupsError: {
    id: 'controlpanels.usersGroups.user.createdGroupsError',
    defaultMessage: '{{name}} was added, but not to these groups: {{groups}}',
  },
  groupsSearch: {
    id: 'controlpanels.usersGroups.groups.search',
    defaultMessage: 'Search by title or id',
  },
  groupsColumnTitle: {
    id: 'controlpanels.usersGroups.groups.columnTitle',
    defaultMessage: 'Title',
  },
  groupsColumnMembers: {
    id: 'controlpanels.usersGroups.groups.columnMembers',
    defaultMessage: 'Members',
  },
  groupsLoading: {
    id: 'controlpanels.usersGroups.groups.loading',
    defaultMessage: 'Loading groups…',
  },
  groupsLoadError: {
    id: 'controlpanels.usersGroups.groups.loadError',
    defaultMessage: "The groups couldn't be loaded.",
  },
  groupsSearchFirst: {
    id: 'controlpanels.usersGroups.groups.searchFirst',
    defaultMessage: 'Search to list groups',
  },
  groupsSearchFirstHint: {
    id: 'controlpanels.usersGroups.groups.searchFirstHint',
    defaultMessage:
      'This site has many groups, so they are listed only after a search.',
  },
  groupsNoMatches: {
    id: 'controlpanels.usersGroups.groups.noMatches',
    defaultMessage: 'No groups found.',
  },
  groupsShown: {
    id: 'controlpanels.usersGroups.groups.shown',
    defaultMessage: 'Groups shown: {{number}}',
  },
  groupsLoggedIn: {
    id: 'controlpanels.usersGroups.groups.loggedIn',
    defaultMessage: 'Logged-in users',
  },
  groupAdd: {
    id: 'controlpanels.usersGroups.group.add',
    defaultMessage: 'Add group',
  },
  groupLoading: {
    id: 'controlpanels.usersGroups.group.loading',
    defaultMessage: 'Loading the group…',
  },
  groupLoadError: {
    id: 'controlpanels.usersGroups.group.loadError',
    defaultMessage: "The group couldn't be loaded.",
  },
  groupProperties: {
    id: 'controlpanels.usersGroups.group.properties',
    defaultMessage: 'Properties',
  },
  groupTitle: {
    id: 'controlpanels.usersGroups.group.title',
    defaultMessage: 'Title',
  },
  groupId: {
    id: 'controlpanels.usersGroups.group.id',
    defaultMessage: 'Id',
  },
  groupIdHelp: {
    id: 'controlpanels.usersGroups.group.idHelp',
    defaultMessage: "It can't be changed later.",
  },
  groupDescription: {
    id: 'controlpanels.usersGroups.group.description',
    defaultMessage: 'Description',
  },
  groupMembers: {
    id: 'controlpanels.usersGroups.group.members',
    defaultMessage: 'Members',
  },
  groupNoMembers: {
    id: 'controlpanels.usersGroups.group.noMembers',
    defaultMessage: 'No members yet.',
  },
  groupMemberOfCount: {
    id: 'controlpanels.usersGroups.group.memberCount',
    defaultMessage: 'Group, members: {{number}}',
  },
  groupMemberGroup: {
    id: 'controlpanels.usersGroups.group.memberGroup',
    defaultMessage: 'Group',
  },
  groupMembersNow: {
    id: 'controlpanels.usersGroups.group.membersNow',
    defaultMessage: 'Members are added and removed at once, without saving.',
  },
  groupMembersMore: {
    id: 'controlpanels.usersGroups.group.membersMore',
    defaultMessage: 'Show more members',
  },
  groupMembersShown: {
    id: 'controlpanels.usersGroups.group.membersShown',
    defaultMessage: 'Showing {{shown}} of {{number}} members',
  },
  groupMemberAdd: {
    id: 'controlpanels.usersGroups.group.memberAdd',
    defaultMessage: 'Add members',
  },
  groupMemberSearch: {
    id: 'controlpanels.usersGroups.group.memberSearch',
    defaultMessage: 'Search users and groups',
  },
  groupMemberSearchUsers: {
    id: 'controlpanels.usersGroups.group.memberSearchUsers',
    defaultMessage: 'Search users',
  },
  groupMemberNoMatches: {
    id: 'controlpanels.usersGroups.group.memberNoMatches',
    defaultMessage: 'Nobody found.',
  },
  groupMemberSearching: {
    id: 'controlpanels.usersGroups.group.memberSearching',
    defaultMessage: 'Searching…',
  },
  groupMemberSearchError: {
    id: 'controlpanels.usersGroups.group.memberSearchError',
    defaultMessage: "The search didn't work. Try again.",
  },
  groupMemberRemove: {
    id: 'controlpanels.usersGroups.group.memberRemove',
    defaultMessage: 'Remove',
  },
  groupMemberRemoveNamed: {
    id: 'controlpanels.usersGroups.group.memberRemoveNamed',
    defaultMessage: 'Remove {{name}}',
  },
  groupMemberAdded: {
    id: 'controlpanels.usersGroups.group.memberAdded',
    defaultMessage: '{{name}} added to {{group}}',
  },
  groupMemberRemoved: {
    id: 'controlpanels.usersGroups.group.memberRemoved',
    defaultMessage: '{{name}} removed from {{group}}',
  },
  groupMemberAddError: {
    id: 'controlpanels.usersGroups.group.memberAddError',
    defaultMessage: "{{name}} couldn't be added.",
  },
  groupMemberRemoveError: {
    id: 'controlpanels.usersGroups.group.memberRemoveError',
    defaultMessage: "{{name}} couldn't be removed.",
  },
  groupDelete: {
    id: 'controlpanels.usersGroups.group.delete',
    defaultMessage: 'Delete group',
  },
  groupDeleteTitle: {
    id: 'controlpanels.usersGroups.group.deleteTitle',
    defaultMessage: 'Delete {{name}}?',
  },
  groupDeleteExplanation: {
    id: 'controlpanels.usersGroups.group.deleteExplanation',
    defaultMessage:
      "Its members aren't deleted, but they lose the roles this group gives them. This can't be undone.",
  },
  groupDeleted: {
    id: 'controlpanels.usersGroups.group.deleted',
    defaultMessage: '{{name}} deleted',
  },
  groupDeleteError: {
    id: 'controlpanels.usersGroups.group.deleteError',
    defaultMessage: "{{name}} couldn't be deleted",
  },
  groupSaved: {
    id: 'controlpanels.usersGroups.group.saved',
    defaultMessage: '{{name}} saved',
  },
  groupSaveError: {
    id: 'controlpanels.usersGroups.group.saveError',
    defaultMessage: "The group couldn't be saved.",
  },
  groupNotSaved: {
    id: 'controlpanels.usersGroups.group.notSaved',
    defaultMessage: "Plone didn't save these changes: {{fields}}.",
  },
  groupCreated: {
    id: 'controlpanels.usersGroups.group.created',
    defaultMessage: '{{name}} added',
  },
  groupCreateError: {
    id: 'controlpanels.usersGroups.group.createError',
    defaultMessage: "The group couldn't be added.",
  },
  noticeDetails: {
    id: 'controlpanels.usersGroups.notice.details',
    defaultMessage: 'Details',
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
      'This group gives the Manager role. Only Managers can change its roles and members, or delete it.',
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
    defaultMessage: 'Only Managers can change them.',
  },
  skipSelf: {
    id: 'controlpanels.usersGroups.skip.self',
    defaultMessage: "It's you.",
  },
  skipOwnAccess: {
    id: 'controlpanels.usersGroups.skip.ownAccess',
    defaultMessage: 'You would lose your own access.',
  },
  skipUnchanged: {
    id: 'controlpanels.usersGroups.skip.unchanged',
    defaultMessage: 'Nothing to change.',
  },
  skipInherited: {
    id: 'controlpanels.usersGroups.skip.inherited',
    defaultMessage: 'It comes from another group.',
  },
  skipNoEmail: {
    id: 'controlpanels.usersGroups.skip.noEmail',
    defaultMessage: 'No email address.',
  },
  bulkSelection: {
    id: 'controlpanels.usersGroups.bulk.selection',
    defaultMessage: 'Selection',
  },
  bulkSelected: {
    id: 'controlpanels.usersGroups.bulk.selected',
    defaultMessage: 'Selected: {{number}}',
  },
  bulkSelect: {
    id: 'controlpanels.usersGroups.bulk.select',
    defaultMessage: 'Select {{name}}',
  },
  bulkClear: {
    id: 'controlpanels.usersGroups.bulk.clear',
    defaultMessage: 'Clear selection',
  },
  bulkAddToGroup: {
    id: 'controlpanels.usersGroups.bulk.addToGroup',
    defaultMessage: 'Add to group',
  },
  bulkRemoveFromGroup: {
    id: 'controlpanels.usersGroups.bulk.removeFromGroup',
    defaultMessage: 'Remove from group',
  },
  bulkAddRole: {
    id: 'controlpanels.usersGroups.bulk.addRole',
    defaultMessage: 'Assign role',
  },
  bulkRemoveRole: {
    id: 'controlpanels.usersGroups.bulk.removeRole',
    defaultMessage: 'Remove role',
  },
  bulkResetPassword: {
    id: 'controlpanels.usersGroups.bulk.resetPassword',
    defaultMessage: 'Send password reset',
  },
  bulkDeleteUsers: {
    id: 'controlpanels.usersGroups.bulk.deleteUsers',
    defaultMessage: 'Delete users',
  },
  bulkDeleteGroups: {
    id: 'controlpanels.usersGroups.bulk.deleteGroups',
    defaultMessage: 'Delete groups',
  },
  bulkGroup: {
    id: 'controlpanels.usersGroups.bulk.group',
    defaultMessage: 'Group',
  },
  bulkRole: {
    id: 'controlpanels.usersGroups.bulk.role',
    defaultMessage: 'Role',
  },
  bulkAffected: {
    id: 'controlpanels.usersGroups.bulk.affected',
    defaultMessage: 'Will be changed: {{number}}',
  },
  bulkSkipped: {
    id: 'controlpanels.usersGroups.bulk.skipped',
    defaultMessage: 'Left out: {{number}}',
  },
  bulkResetExplanation: {
    id: 'controlpanels.usersGroups.bulk.resetExplanation',
    defaultMessage:
      'Each of them gets an email with a link to choose a new password.',
  },
  bulkDeleteUsersExplanation: {
    id: 'controlpanels.usersGroups.bulk.deleteUsersExplanation',
    defaultMessage: "This can't be undone.",
  },
  bulkDeleteGroupsExplanation: {
    id: 'controlpanels.usersGroups.bulk.deleteGroupsExplanation',
    defaultMessage:
      "Their members aren't deleted, but they lose the roles these groups give them. This can't be undone.",
  },
  bulkDone: {
    id: 'controlpanels.usersGroups.bulk.done',
    defaultMessage: '{{action}}: {{number}} done',
  },
  bulkOutcome: {
    id: 'controlpanels.usersGroups.bulk.outcome',
    defaultMessage:
      '{{action}}: {{succeeded}} done, {{failed}} failed, {{skipped}} left out',
  },
  bulkRetry: {
    id: 'controlpanels.usersGroups.bulk.retry',
    defaultMessage: 'Retry failed',
  },
  bulkCopy: {
    id: 'controlpanels.usersGroups.bulk.copy',
    defaultMessage: 'Copy error details',
  },
  bulkCopied: {
    id: 'controlpanels.usersGroups.bulk.copied',
    defaultMessage: 'Error details copied',
  },
  bulkCopyError: {
    id: 'controlpanels.usersGroups.bulk.copyError',
    defaultMessage: "The error details couldn't be copied",
  },
  bulkDismiss: {
    id: 'controlpanels.usersGroups.bulk.dismiss',
    defaultMessage: 'Dismiss',
  },
  matrixMode: {
    id: 'controlpanels.usersGroups.matrix.mode',
    defaultMessage: 'Show',
  },
  matrixModeGroups: {
    id: 'controlpanels.usersGroups.matrix.modeGroups',
    defaultMessage: 'Memberships',
  },
  matrixModeRoles: {
    id: 'controlpanels.usersGroups.matrix.modeRoles',
    defaultMessage: 'Roles',
  },
  matrixSearchUsers: {
    id: 'controlpanels.usersGroups.matrix.searchUsers',
    defaultMessage: 'Search users',
  },
  matrixSearchGroups: {
    id: 'controlpanels.usersGroups.matrix.searchGroups',
    defaultMessage: 'Search groups',
  },
  matrixOnlyTheirs: {
    id: 'controlpanels.usersGroups.matrix.onlyTheirs',
    defaultMessage: 'Only the groups of the listed users',
  },
  matrixFilterFirst: {
    id: 'controlpanels.usersGroups.matrix.filterFirst',
    defaultMessage: 'Search users or choose a group',
  },
  matrixFilterFirstHint: {
    id: 'controlpanels.usersGroups.matrix.filterFirstHint',
    defaultMessage:
      'This site has many users or groups, so memberships are only listed after a search.',
  },
  matrixManyGroups: {
    id: 'controlpanels.usersGroups.matrix.manyGroups',
    defaultMessage:
      'Only the groups of the listed users are shown. Search groups to see others.',
  },
  matrixRolesReadOnly: {
    id: 'controlpanels.usersGroups.matrix.rolesReadOnly',
    defaultMessage: "Roles can't be changed here: open a user to change them.",
  },
  matrixRoleUnresolved: {
    id: 'controlpanels.usersGroups.matrix.roleUnresolved',
    defaultMessage: 'They have this role, assigned or from a group.',
  },
  matrixRoleDirect: {
    id: 'controlpanels.usersGroups.matrix.roleDirect',
    defaultMessage: 'Assigned to the user.',
  },
  matrixVia: {
    id: 'controlpanels.usersGroups.matrix.via',
    defaultMessage: 'Member through {{group}}: remove them from there.',
  },
  matrixSaving: {
    id: 'controlpanels.usersGroups.matrix.saving',
    defaultMessage: 'Saving…',
  },
  matrixRemoved: {
    id: 'controlpanels.usersGroups.matrix.removed',
    defaultMessage: '{{name}} removed from {{group}}',
  },
  matrixAddError: {
    id: 'controlpanels.usersGroups.matrix.addError',
    defaultMessage: "{{name}} couldn't be added to {{group}}.",
  },
  matrixRemoveError: {
    id: 'controlpanels.usersGroups.matrix.removeError',
    defaultMessage: "{{name}} couldn't be removed from {{group}}.",
  },
  matrixAddAll: {
    id: 'controlpanels.usersGroups.matrix.addAll',
    defaultMessage: 'Add all listed users…',
  },
  matrixRemoveAll: {
    id: 'controlpanels.usersGroups.matrix.removeAll',
    defaultMessage: 'Remove all listed users…',
  },
  matrixNoGroups: {
    id: 'controlpanels.usersGroups.matrix.noGroups',
    defaultMessage: 'No groups to show',
  },
  matrixGroupsShown: {
    id: 'controlpanels.usersGroups.matrix.groupsShown',
    defaultMessage: 'Groups shown: {{shown}} of {{number}}',
  },
  matrixMoreGroups: {
    id: 'controlpanels.usersGroups.matrix.moreGroups',
    defaultMessage: 'Show more groups',
  },
  csvExport: {
    id: 'controlpanels.usersGroups.csv.export',
    defaultMessage: 'Export CSV',
  },
  csvExportHelp: {
    id: 'controlpanels.usersGroups.csv.exportHelp',
    defaultMessage:
      'The exported file has the roles and groups users really have, also through other groups, with at most 25 groups for each user.',
  },
  csvExportError: {
    id: 'controlpanels.usersGroups.csv.exportError',
    defaultMessage: "The users couldn't be exported.",
  },
  csvImport: {
    id: 'controlpanels.usersGroups.csv.import',
    defaultMessage: 'Import users…',
  },
  csvImportTitle: {
    id: 'controlpanels.usersGroups.csv.importTitle',
    defaultMessage: 'Import users',
  },
  csvIntro: {
    id: 'controlpanels.usersGroups.csv.intro',
    defaultMessage:
      'Choose a CSV file with one user in each row. You can check them before anything is changed.',
  },
  csvRequired: {
    id: 'controlpanels.usersGroups.csv.required',
    defaultMessage: 'Columns the file needs: {{columns}}.',
  },
  csvOptional: {
    id: 'controlpanels.usersGroups.csv.optional',
    defaultMessage:
      'It can also have: {{columns}}. Separate several roles or groups with commas.',
  },
  csvPasswordHelp: {
    id: 'controlpanels.usersGroups.csv.passwordHelp',
    defaultMessage:
      'Users without a password in the file get an email with a link to choose one.',
  },
  csvTemplate: {
    id: 'controlpanels.usersGroups.csv.template',
    defaultMessage: 'Download a template',
  },
  csvChoose: {
    id: 'controlpanels.usersGroups.csv.choose',
    defaultMessage: 'Choose a file',
  },
  csvChooseOther: {
    id: 'controlpanels.usersGroups.csv.chooseOther',
    defaultMessage: 'Choose another file',
  },
  csvReading: {
    id: 'controlpanels.usersGroups.csv.reading',
    defaultMessage: 'Checking the file…',
  },
  csvReadError: {
    id: 'controlpanels.usersGroups.csv.readError',
    defaultMessage: "The file couldn't be read.",
  },
  csvNoRows: {
    id: 'controlpanels.usersGroups.csv.noRows',
    defaultMessage: 'The file has no users.',
  },
  csvMissingColumn: {
    id: 'controlpanels.usersGroups.csv.missingColumn',
    defaultMessage: 'The file has no column "{{column}}".',
  },
  csvPreview: {
    id: 'controlpanels.usersGroups.csv.preview',
    defaultMessage:
      'To import: {{ready}}. Left out because of a problem: {{blocked}}.',
  },
  csvCleaned: {
    id: 'controlpanels.usersGroups.csv.cleaned',
    defaultMessage:
      'Roles and groups that users only get from their groups are left out of the list: they get them anyway.',
  },
  csvIgnoredColumns: {
    id: 'controlpanels.usersGroups.csv.ignoredColumns',
    defaultMessage: 'These columns are ignored: {{columns}}.',
  },
  csvRowsShown: {
    id: 'controlpanels.usersGroups.csv.rowsShown',
    defaultMessage:
      'Rows shown: {{number}} of {{total}}. The ones with problems come first.',
  },
  csvColumnLine: {
    id: 'controlpanels.usersGroups.csv.columnLine',
    defaultMessage: 'Line',
  },
  csvColumnCheck: {
    id: 'controlpanels.usersGroups.csv.columnCheck',
    defaultMessage: 'Check',
  },
  csvReady: {
    id: 'controlpanels.usersGroups.csv.ready',
    defaultMessage: 'Ready',
  },
  csvBlocked: {
    id: 'controlpanels.usersGroups.csv.blocked',
    defaultMessage: "Won't be imported",
  },
  csvTooManyCells: {
    id: 'controlpanels.usersGroups.csv.tooManyCells',
    defaultMessage: 'More cells than columns',
  },
  csvNoUsername: {
    id: 'controlpanels.usersGroups.csv.noUsername',
    defaultMessage: 'No username',
  },
  csvNoEmail: {
    id: 'controlpanels.usersGroups.csv.noEmail',
    defaultMessage: 'No email address',
  },
  csvBadEmail: {
    id: 'controlpanels.usersGroups.csv.badEmail',
    defaultMessage: "The email address isn't valid",
  },
  csvDuplicate: {
    id: 'controlpanels.usersGroups.csv.duplicate',
    defaultMessage: 'The same user as in line {{line}}',
  },
  csvExists: {
    id: 'controlpanels.usersGroups.csv.exists',
    defaultMessage: 'The site already has this user',
  },
  csvUnknownRoles: {
    id: 'controlpanels.usersGroups.csv.unknownRoles',
    defaultMessage:
      "Without these roles, which the site doesn't have: {{names}}",
  },
  csvRefusedRoles: {
    id: 'controlpanels.usersGroups.csv.refusedRoles',
    defaultMessage:
      "Without these roles, which you can't give to a new user: {{names}}",
  },
  csvUnknownGroups: {
    id: 'controlpanels.usersGroups.csv.unknownGroups',
    defaultMessage:
      "Without these groups, which the site doesn't have: {{names}}",
  },
  csvRefusedGroups: {
    id: 'controlpanels.usersGroups.csv.refusedGroups',
    defaultMessage:
      "Without these groups, which you can't add users to: {{names}}",
  },
  csvConfirm: {
    id: 'controlpanels.usersGroups.csv.confirm',
    defaultMessage: 'Import: {{number}}',
  },
  csvImporting: {
    id: 'controlpanels.usersGroups.csv.importing',
    defaultMessage: 'Importing the users. This can take a while.',
  },
  csvImportError: {
    id: 'controlpanels.usersGroups.csv.importError',
    defaultMessage: "The users couldn't be imported.",
  },
  csvMaybeImported: {
    id: 'controlpanels.usersGroups.csv.maybeImported',
    defaultMessage:
      'Some may have been created: look at the list before you try again.',
  },
  csvRefused: {
    id: 'controlpanels.usersGroups.csv.refused',
    defaultMessage: 'Plone refused the file, and no user was created.',
  },
  csvResult: {
    id: 'controlpanels.usersGroups.csv.result',
    defaultMessage: 'Users created: {{created}}. Not created: {{failed}}.',
  },
  csvFailedRows: {
    id: 'controlpanels.usersGroups.csv.failedRows',
    defaultMessage: 'Not created',
  },
  csvMissingGroups: {
    id: 'controlpanels.usersGroups.csv.missingGroups',
    defaultMessage: 'Created, but not added to all their groups',
  },
  csvRowName: {
    id: 'controlpanels.usersGroups.csv.rowName',
    defaultMessage: 'Line {{line}}, {{name}}',
  },
  csvClose: {
    id: 'controlpanels.usersGroups.csv.close',
    defaultMessage: 'Close',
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
  ownAccess: messages.skipOwnAccess,
  unchanged: messages.skipUnchanged,
  inherited: messages.skipInherited,
  noEmail: messages.skipNoEmail,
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
