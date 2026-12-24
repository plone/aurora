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
    defaultMessage:
      'Manage who can sign in, what they can do and which groups they belong to.',
  },
  panelSettings: {
    id: 'controlpanels.usersGroups.panel.settings',
    defaultMessage: 'Change the settings',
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
    defaultMessage: 'Search',
  },
  usersFilterGroup: {
    id: 'controlpanels.usersGroups.users.filterGroup',
    defaultMessage: 'Group',
  },
  usersAllGroups: {
    id: 'controlpanels.usersGroups.users.allGroups',
    defaultMessage: 'Any group',
  },
  usersFilterRole: {
    id: 'controlpanels.usersGroups.users.filterRole',
    defaultMessage: 'Role',
  },
  usersAllRoles: {
    id: 'controlpanels.usersGroups.users.allRoles',
    defaultMessage: 'Any role',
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
    defaultMessage: '+{{number}}',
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
      "This site has many users, so they aren't listed until you search. Type at least 2 characters of a name, username or email, or choose a group.",
  },
  usersNoMatches: {
    id: 'controlpanels.usersGroups.users.noMatches',
    defaultMessage: 'No users match.',
  },
  usersShown: {
    id: 'controlpanels.usersGroups.users.shown',
    defaultMessage: '{{number}} users',
  },
  usersMayHaveMore: {
    id: 'controlpanels.usersGroups.users.mayHaveMore',
    defaultMessage:
      'Showing the first {{number}} users. Sorting only covers these: refine the search to narrow them down.',
  },
  usersShownOf: {
    id: 'controlpanels.usersGroups.users.shownOf',
    defaultMessage: 'Showing {{number}} of {{total}} users.',
  },
  usersRoleMayHaveMore: {
    id: 'controlpanels.usersGroups.users.roleMayHaveMore',
    defaultMessage:
      'Only the first {{total}} users were checked for this role. Found: {{number}}. Load more, or refine the search.',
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
  usersSearchPlaceholder: {
    id: 'controlpanels.usersGroups.users.searchPlaceholder',
    defaultMessage: 'Name, username or email',
  },
  usersFilters: {
    id: 'controlpanels.usersGroups.users.filters',
    defaultMessage: 'Filters',
  },
  usersFiltersCount: {
    id: 'controlpanels.usersGroups.users.filtersCount',
    defaultMessage: 'Filters · {{number}}',
  },
  usersFiltersShow: {
    id: 'controlpanels.usersGroups.users.filtersShow',
    defaultMessage: 'Show results',
  },
  usersProtected: {
    id: 'controlpanels.usersGroups.users.protected',
    defaultMessage: 'Protected',
  },
  usersNew: {
    id: 'controlpanels.usersGroups.users.new',
    defaultMessage: 'New',
  },
  usersView: {
    id: 'controlpanels.usersGroups.users.view',
    defaultMessage: 'View',
  },
  usersChangeInSettings: {
    id: 'controlpanels.usersGroups.users.changeInSettings',
    defaultMessage: 'Change this in Settings',
  },
  usersNoMatchesSearch: {
    id: 'controlpanels.usersGroups.users.noMatchesSearch',
    defaultMessage: 'No users match "{{search}}".',
  },
  usersNoMatchesFilters: {
    id: 'controlpanels.usersGroups.users.noMatchesFilters',
    defaultMessage: 'No users match these filters: {{filters}}.',
  },
  usersNoMatchesLoaded: {
    id: 'controlpanels.usersGroups.users.noMatchesLoaded',
    defaultMessage:
      'None of the first {{number}} users match these filters: {{filters}}. There are more: load them, or refine the search.',
  },
  usersNoMatchesBoth: {
    id: 'controlpanels.usersGroups.users.noMatchesBoth',
    defaultMessage:
      'No users match "{{search}}" with these filters: {{filters}}.',
  },
  usersClearSearch: {
    id: 'controlpanels.usersGroups.users.clearSearch',
    defaultMessage: 'Clear search',
  },
  usersClearFilters: {
    id: 'controlpanels.usersGroups.users.clearFilters',
    defaultMessage: 'Clear filters',
  },
  usersShownOne: {
    id: 'controlpanels.usersGroups.users.shownOne',
    defaultMessage: '{{number}} user',
  },
  usersDelete: {
    id: 'controlpanels.usersGroups.users.delete',
    defaultMessage: 'Delete…',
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
  userGroupAdd: {
    id: 'controlpanels.usersGroups.user.groupAdd',
    defaultMessage: 'Add to group',
  },
  userGroupSearch: {
    id: 'controlpanels.usersGroups.user.groupSearch',
    defaultMessage: 'Find a group',
  },
  userGroupsLimited: {
    id: 'controlpanels.usersGroups.user.groupsLimited',
    defaultMessage:
      'Only the first {{number}} groups are listed. Type to find others.',
  },
  userGroupUndo: {
    id: 'controlpanels.usersGroups.user.groupUndo',
    defaultMessage: 'Undo',
  },
  userGroupUndoNamed: {
    id: 'controlpanels.usersGroups.user.groupUndoNamed',
    defaultMessage: 'Undo the change to {{group}}',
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
    defaultMessage:
      'Sends an email with a link to choose a new password. The current password keeps working until then.',
  },
  userPasswordNoEmail: {
    id: 'controlpanels.usersGroups.user.passwordNoEmail',
    defaultMessage: 'This user has no email address to send a link to.',
  },
  userPasswordSend: {
    id: 'controlpanels.usersGroups.user.passwordSend',
    defaultMessage: 'Send password reset link',
  },
  userPasswordSent: {
    id: 'controlpanels.usersGroups.user.passwordSent',
    defaultMessage: 'Password reset link sent to {{name}}',
  },
  userPasswordError: {
    id: 'controlpanels.usersGroups.user.passwordError',
    defaultMessage: "The link couldn't be sent to {{name}}",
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
    defaultMessage:
      "The account and its group memberships are removed. The content they created is kept. This can't be undone.",
  },
  userDeleteLocalRoles: {
    id: 'controlpanels.usersGroups.user.deleteLocalRoles',
    defaultMessage: 'Also remove their local roles',
  },
  userDeleteLocalRolesHelp: {
    id: 'controlpanels.usersGroups.user.deleteLocalRolesHelp',
    defaultMessage: "So a future user with the same id doesn't get them.",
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
    defaultMessage: 'Unsaved changes in {{sections}}',
  },
  userLeaveTitle: {
    id: 'controlpanels.usersGroups.user.leaveTitle',
    defaultMessage: 'Discard unsaved changes?',
  },
  userLeaveDescription: {
    id: 'controlpanels.usersGroups.user.leaveDescription',
    defaultMessage:
      "You changed {{name}} but didn't save. If you leave now, these changes are lost:",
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
    defaultMessage: 'Send a link to set the password',
  },
  userPasswordLinkHelp: {
    id: 'controlpanels.usersGroups.user.passwordLinkHelp',
    defaultMessage:
      'They get an email and choose their own password. Recommended.',
  },
  userPasswordNow: {
    id: 'controlpanels.usersGroups.user.passwordNow',
    defaultMessage: 'Set the password now',
  },
  userCreate: {
    id: 'controlpanels.usersGroups.user.create',
    defaultMessage: 'Create user',
  },
  userCreated: {
    id: 'controlpanels.usersGroups.user.created',
    defaultMessage: '{{name}} created',
  },
  userCreateError: {
    id: 'controlpanels.usersGroups.user.createError',
    defaultMessage: "The user couldn't be added.",
  },
  userCreatedGroupsError: {
    id: 'controlpanels.usersGroups.user.createdGroupsError',
    defaultMessage:
      "{{name}} was created, but Plone didn't add them to these groups. Try again in their sheet, or ask a Manager.",
  },
  userUnsavedMark: {
    id: 'controlpanels.usersGroups.user.unsavedMark',
    defaultMessage: 'Unsaved changes',
  },
  userChange: {
    id: 'controlpanels.usersGroups.user.change',
    defaultMessage: '{{field}}: {{value}}',
  },
  userChangeRemoved: {
    id: 'controlpanels.usersGroups.user.changeRemoved',
    defaultMessage: '{{field}}: removed',
  },
  userChangeGroupAdded: {
    id: 'controlpanels.usersGroups.user.changeGroupAdded',
    defaultMessage: 'Added to group: {{group}}',
  },
  userChangeGroupRemoved: {
    id: 'controlpanels.usersGroups.user.changeGroupRemoved',
    defaultMessage: 'Removed from group: {{group}}',
  },
  userChangeRoleAdded: {
    id: 'controlpanels.usersGroups.user.changeRoleAdded',
    defaultMessage: 'Role added: {{role}}',
  },
  userChangeRoleRemoved: {
    id: 'controlpanels.usersGroups.user.changeRoleRemoved',
    defaultMessage: 'Role removed: {{role}}',
  },
  userYou: {
    id: 'controlpanels.usersGroups.user.you',
    defaultMessage: 'You',
  },
  userGroupNew: {
    id: 'controlpanels.usersGroups.user.groupNew',
    defaultMessage: '{{group}} · new',
  },
  userNestedGroups: {
    id: 'controlpanels.usersGroups.user.nestedGroups',
    defaultMessage: 'Through other groups',
  },
  userNestedGroupsHelp: {
    id: 'controlpanels.usersGroups.user.nestedGroupsHelp',
    defaultMessage: 'Change these in the groups themselves.',
  },
  userReadOnly: {
    id: 'controlpanels.usersGroups.user.readOnly',
    defaultMessage: 'Read-only for you',
  },
  userReadOnlyManager: {
    id: 'controlpanels.usersGroups.user.readOnlyManager',
    defaultMessage:
      '{{name}} has the Manager role. As a Site Administrator you can view this account, but not change it, reset its password or delete it. Ask a Manager if something needs to change.',
  },
  userOwnAccount: {
    id: 'controlpanels.usersGroups.user.ownAccount',
    defaultMessage: 'This is your account',
  },
  userOwnAccountHelp: {
    id: 'controlpanels.usersGroups.user.ownAccountHelp',
    defaultMessage:
      'Changes that would lock you out of Site setup are blocked. Another Manager can make them.',
  },
  userUsernameFixed: {
    id: 'controlpanels.usersGroups.user.usernameFixed',
    defaultMessage: "Usernames can't be changed.",
  },
  userPasswordAtOnce: {
    id: 'controlpanels.usersGroups.user.passwordAtOnce',
    defaultMessage: 'Sent right away, not with Save.',
  },
  userPasswordManagerOnly: {
    id: 'controlpanels.usersGroups.user.passwordManagerOnly',
    defaultMessage: 'Only Managers can send a password reset to a Manager.',
  },
  userDeleteManagerOnly: {
    id: 'controlpanels.usersGroups.user.deleteManagerOnly',
    defaultMessage: 'Only Managers can delete a Manager.',
  },
  userDeleteHelp: {
    id: 'controlpanels.usersGroups.user.deleteHelp',
    defaultMessage:
      'Removes the account and its group memberships. The content they created is kept.',
  },
  userDeleteOpen: {
    id: 'controlpanels.usersGroups.user.deleteOpen',
    defaultMessage: 'Delete user…',
  },
  userCreatedGroupsTitle: {
    id: 'controlpanels.usersGroups.user.createdGroupsTitle',
    defaultMessage: 'User created. Not added to: {{groups}}',
  },
  userCreatedOpen: {
    id: 'controlpanels.usersGroups.user.createdOpen',
    defaultMessage: 'Open {{name}}',
  },
  userAddHelp: {
    id: 'controlpanels.usersGroups.user.addHelp',
    defaultMessage: 'The new user can sign in as soon as the account exists.',
  },
  userEmailLogin: {
    id: 'controlpanels.usersGroups.user.emailLogin',
    defaultMessage: 'Used to sign in.',
  },
  userUsernameTaken: {
    id: 'controlpanels.usersGroups.user.usernameTaken',
    defaultMessage: 'This username is already taken.',
  },
  userPasswordNowHelp: {
    id: 'controlpanels.usersGroups.user.passwordNowHelp',
    defaultMessage: 'You choose it and share it with them yourself.',
  },
  userPasswordLength: {
    id: 'controlpanels.usersGroups.user.passwordLength',
    defaultMessage: 'At least {{number}} characters.',
  },
  userPasswordConfirm: {
    id: 'controlpanels.usersGroups.user.passwordConfirm',
    defaultMessage: 'Confirm password',
  },
  userPasswordMismatch: {
    id: 'controlpanels.usersGroups.user.passwordMismatch',
    defaultMessage: "The passwords don't match.",
  },
  userRolesAtCreation: {
    id: 'controlpanels.usersGroups.user.rolesAtCreation',
    defaultMessage:
      'At creation Plone accepts only the roles you hold, plus Member.',
  },
  userGroupsGiveRoles: {
    id: 'controlpanels.usersGroups.user.groupsGiveRoles',
    defaultMessage: 'They will also get the roles of these groups: {{roles}}.',
  },
  userRoleFromGroup: {
    id: 'controlpanels.usersGroups.user.roleFromGroup',
    defaultMessage: '{{role}} (from {{group}})',
  },
  userRequiredMark: {
    id: 'controlpanels.usersGroups.user.requiredMark',
    defaultMessage: 'Required',
  },
  groupsSearch: {
    id: 'controlpanels.usersGroups.groups.search',
    defaultMessage: 'Search',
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
      "This site has many groups, so they aren't listed until you search. Type at least 2 characters of a group's id.",
  },
  groupsNoMatches: {
    id: 'controlpanels.usersGroups.groups.noMatches',
    defaultMessage: 'No groups found.',
  },
  groupsShown: {
    id: 'controlpanels.usersGroups.groups.shown',
    defaultMessage: '{{number}} groups',
  },
  groupsLoggedIn: {
    id: 'controlpanels.usersGroups.groups.loggedIn',
    defaultMessage: 'Logged-in users',
  },
  groupsManageMembers: {
    id: 'controlpanels.usersGroups.groups.manageMembers',
    defaultMessage: 'Manage members',
  },
  groupsEveryone: {
    id: 'controlpanels.usersGroups.groups.everyone',
    defaultMessage: 'Everyone who signs in',
  },
  groupsRolesNotReported: {
    id: 'controlpanels.usersGroups.groups.rolesNotReported',
    defaultMessage: 'Not reported by Plone',
  },
  groupsSearchPlaceholder: {
    id: 'controlpanels.usersGroups.groups.searchPlaceholder',
    defaultMessage: 'Group name or id',
  },
  groupsSearchById: {
    id: 'controlpanels.usersGroups.groups.searchById',
    defaultMessage: 'Search by group id',
  },
  groupsNoMatchesSearch: {
    id: 'controlpanels.usersGroups.groups.noMatchesSearch',
    defaultMessage: 'No groups match "{{search}}".',
  },
  groupsNoMatchesFilters: {
    id: 'controlpanels.usersGroups.groups.noMatchesFilters',
    defaultMessage: 'No groups match these filters: {{filters}}.',
  },
  groupsNoMatchesBoth: {
    id: 'controlpanels.usersGroups.groups.noMatchesBoth',
    defaultMessage:
      'No groups match "{{search}}" with these filters: {{filters}}.',
  },
  groupsShownOne: {
    id: 'controlpanels.usersGroups.groups.shownOne',
    defaultMessage: '{{number}} group',
  },
  groupsShownOf: {
    id: 'controlpanels.usersGroups.groups.shownOf',
    defaultMessage: 'Showing {{number}} of {{total}} groups.',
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
    defaultMessage: 'Group id',
  },
  groupIdHelp: {
    id: 'controlpanels.usersGroups.group.idHelp',
    defaultMessage: "Suggested from the title. Can't be changed later.",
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
    defaultMessage: 'Group · {{number}} members',
  },
  groupMemberGroup: {
    id: 'controlpanels.usersGroups.group.memberGroup',
    defaultMessage: 'Group',
  },
  groupMembersNow: {
    id: 'controlpanels.usersGroups.group.membersNow',
    defaultMessage:
      'Adding or removing members is saved right away, not with Save.',
  },
  groupMembersMore: {
    id: 'controlpanels.usersGroups.group.membersMore',
    defaultMessage: 'Show more',
  },
  groupMembersShown: {
    id: 'controlpanels.usersGroups.group.membersShown',
    defaultMessage: 'Showing {{shown}} of {{number}}',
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
    defaultMessage: '{{name}} created',
  },
  groupCreateError: {
    id: 'controlpanels.usersGroups.group.createError',
    defaultMessage: "The group couldn't be added.",
  },
  groupCreate: {
    id: 'controlpanels.usersGroups.group.create',
    defaultMessage: 'Create group',
  },
  groupAddHelp: {
    id: 'controlpanels.usersGroups.group.addHelp',
    defaultMessage: 'Members of a group get its roles everywhere on the site.',
  },
  groupIdFixed: {
    id: 'controlpanels.usersGroups.group.idFixed',
    defaultMessage: "Set when the group was created. Can't be changed.",
  },
  groupIdTaken: {
    id: 'controlpanels.usersGroups.group.idTaken',
    defaultMessage: 'A group with this id already exists.',
  },
  groupRolesHelp: {
    id: 'controlpanels.usersGroups.group.rolesHelp',
    defaultMessage: 'Every member of {{name}} gets these roles.',
  },
  groupMembersCount: {
    id: 'controlpanels.usersGroups.group.membersCount',
    defaultMessage: '{{number}} members',
  },
  groupMembersCountOne: {
    id: 'controlpanels.usersGroups.group.membersCountOne',
    defaultMessage: '{{number}} member',
  },
  groupMembersFilter: {
    id: 'controlpanels.usersGroups.group.membersFilter',
    defaultMessage: 'Filter members',
  },
  groupMembersFilterNone: {
    id: 'controlpanels.usersGroups.group.membersFilterNone',
    defaultMessage: 'No members match "{{search}}".',
  },
  groupMembersFilterLoaded: {
    id: 'controlpanels.usersGroups.group.membersFilterLoaded',
    defaultMessage: 'The filter only covers the members shown so far.',
  },
  groupMemberOfCountOne: {
    id: 'controlpanels.usersGroups.group.memberCountOne',
    defaultMessage: 'Group · {{number}} member',
  },
  groupMemberJustAdded: {
    id: 'controlpanels.usersGroups.group.memberJustAdded',
    defaultMessage: 'Added',
  },
  groupMemberRemoving: {
    id: 'controlpanels.usersGroups.group.memberRemoving',
    defaultMessage: 'Removing…',
  },
  groupPickGroups: {
    id: 'controlpanels.usersGroups.group.pickGroups',
    defaultMessage: 'Groups',
  },
  groupPickUsers: {
    id: 'controlpanels.usersGroups.group.pickUsers',
    defaultMessage: 'Users',
  },
  groupEmailNeeded: {
    id: 'controlpanels.usersGroups.group.emailNeeded',
    defaultMessage:
      "Enter an email: a group's email can't be removed yet, only changed.",
  },
  groupCantSaveEmail: {
    id: 'controlpanels.usersGroups.group.cantSaveEmail',
    defaultMessage: "Can't save: enter the group's email again.",
  },
  groupCantSaveTitle: {
    id: 'controlpanels.usersGroups.group.cantSaveTitle',
    defaultMessage: "Can't save: enter the group's title.",
  },
  groupDeleteHelp: {
    id: 'controlpanels.usersGroups.group.deleteHelp',
    defaultMessage:
      'Members keep their accounts but lose the roles they got from {{name}}.',
  },
  groupDeleteOpen: {
    id: 'controlpanels.usersGroups.group.deleteOpen',
    defaultMessage: 'Delete group…',
  },
  groupDeleteManagerOnly: {
    id: 'controlpanels.usersGroups.group.deleteManagerOnly',
    defaultMessage: 'Only Managers can delete a group with Manager.',
  },
  groupMembersManagerOnly: {
    id: 'controlpanels.usersGroups.group.membersManagerOnly',
    defaultMessage: 'Grants Manager: only Managers can change its members.',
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
  roleVia: {
    id: 'controlpanels.usersGroups.roleBadge.via',
    defaultMessage: 'via {{groups}}',
  },
  roleNoSource: {
    id: 'controlpanels.usersGroups.roleBadge.noSource',
    defaultMessage: 'inherited, source not reported',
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
      "You don't hold them, and Plone doesn't accept them when creating a user. Add them in the user's sheet afterwards.",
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
    defaultMessage: "You can't delete your own account.",
  },
  reasonOwnAccess: {
    id: 'controlpanels.usersGroups.reason.ownAccess',
    defaultMessage: 'This would remove your own access to Site setup.',
  },
  reasonLastManager: {
    id: 'controlpanels.usersGroups.reason.lastManager',
    defaultMessage: 'The site would have no Manager left.',
  },
  reasonInheritedRole: {
    id: 'controlpanels.usersGroups.reason.inheritedRole',
    defaultMessage:
      "Inherited from {{groups}}. It may also be assigned directly: Plone can't tell yet, so it stays as it is when you save.",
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
      "Some of its roles or groups were removed, but it wasn't deleted. Try again.",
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
  skipLastManager: {
    id: 'controlpanels.usersGroups.skip.lastManager',
    defaultMessage: 'The last Manager on this site.',
  },
  bulkSelection: {
    id: 'controlpanels.usersGroups.bulk.selection',
    defaultMessage: 'Selection',
  },
  bulkSelected: {
    id: 'controlpanels.usersGroups.bulk.selected',
    defaultMessage: '{{number}} selected',
  },
  bulkSelect: {
    id: 'controlpanels.usersGroups.bulk.select',
    defaultMessage: 'Select {{name}}',
  },
  bulkClear: {
    id: 'controlpanels.usersGroups.bulk.clear',
    defaultMessage: 'Clear',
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
  bulkSkipped: {
    id: 'controlpanels.usersGroups.bulk.skipped',
    defaultMessage: '{{number}} skipped:',
  },
  bulkResetExplanation: {
    id: 'controlpanels.usersGroups.bulk.resetExplanation',
    defaultMessage:
      'Each of them gets an email with a link to choose a new password.',
  },
  bulkDeleteUsersExplanation: {
    id: 'controlpanels.usersGroups.bulk.deleteUsersExplanation',
    defaultMessage:
      "Their accounts and group memberships are removed. The content they created is kept. This can't be undone.",
  },
  bulkDeleteGroupsExplanation: {
    id: 'controlpanels.usersGroups.bulk.deleteGroupsExplanation',
    defaultMessage:
      "Their members aren't deleted, but they lose the roles these groups give them. This can't be undone.",
  },
  bulkOutcome: {
    id: 'controlpanels.usersGroups.bulk.outcome',
    defaultMessage:
      '{{succeeded}} updated, {{skipped}} skipped, {{failed}} failed',
  },
  bulkRetry: {
    id: 'controlpanels.usersGroups.bulk.retry',
    defaultMessage: 'Retry failed ({{number}})',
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
  bulkTitleAddToGroup: {
    id: 'controlpanels.usersGroups.bulk.titleAddToGroup',
    defaultMessage: 'Add {{number}} users to {{target}}?',
  },
  bulkTitleAddToGroupOne: {
    id: 'controlpanels.usersGroups.bulk.titleAddToGroupOne',
    defaultMessage: 'Add {{number}} user to {{target}}?',
  },
  bulkConfirmAddToGroup: {
    id: 'controlpanels.usersGroups.bulk.confirmAddToGroup',
    defaultMessage: 'Add {{number}} users',
  },
  bulkConfirmAddToGroupOne: {
    id: 'controlpanels.usersGroups.bulk.confirmAddToGroupOne',
    defaultMessage: 'Add {{number}} user',
  },
  bulkDoneAddToGroup: {
    id: 'controlpanels.usersGroups.bulk.doneAddToGroup',
    defaultMessage: '{{number}} users added to {{target}}',
  },
  bulkDoneAddToGroupOne: {
    id: 'controlpanels.usersGroups.bulk.doneAddToGroupOne',
    defaultMessage: '{{number}} user added to {{target}}',
  },
  bulkTitleRemoveFromGroup: {
    id: 'controlpanels.usersGroups.bulk.titleRemoveFromGroup',
    defaultMessage: 'Remove {{number}} users from {{target}}?',
  },
  bulkTitleRemoveFromGroupOne: {
    id: 'controlpanels.usersGroups.bulk.titleRemoveFromGroupOne',
    defaultMessage: 'Remove {{number}} user from {{target}}?',
  },
  bulkConfirmRemoveFromGroup: {
    id: 'controlpanels.usersGroups.bulk.confirmRemoveFromGroup',
    defaultMessage: 'Remove {{number}} users',
  },
  bulkConfirmRemoveFromGroupOne: {
    id: 'controlpanels.usersGroups.bulk.confirmRemoveFromGroupOne',
    defaultMessage: 'Remove {{number}} user',
  },
  bulkDoneRemoveFromGroup: {
    id: 'controlpanels.usersGroups.bulk.doneRemoveFromGroup',
    defaultMessage: '{{number}} users removed from {{target}}',
  },
  bulkDoneRemoveFromGroupOne: {
    id: 'controlpanels.usersGroups.bulk.doneRemoveFromGroupOne',
    defaultMessage: '{{number}} user removed from {{target}}',
  },
  bulkTitleAddRole: {
    id: 'controlpanels.usersGroups.bulk.titleAddRole',
    defaultMessage: 'Assign {{target}} to {{number}} users?',
  },
  bulkTitleAddRoleOne: {
    id: 'controlpanels.usersGroups.bulk.titleAddRoleOne',
    defaultMessage: 'Assign {{target}} to {{number}} user?',
  },
  bulkConfirmAddRole: {
    id: 'controlpanels.usersGroups.bulk.confirmAddRole',
    defaultMessage: 'Assign to {{number}} users',
  },
  bulkConfirmAddRoleOne: {
    id: 'controlpanels.usersGroups.bulk.confirmAddRoleOne',
    defaultMessage: 'Assign to {{number}} user',
  },
  bulkDoneAddRole: {
    id: 'controlpanels.usersGroups.bulk.doneAddRole',
    defaultMessage: '{{target}} assigned to {{number}} users',
  },
  bulkDoneAddRoleOne: {
    id: 'controlpanels.usersGroups.bulk.doneAddRoleOne',
    defaultMessage: '{{target}} assigned to {{number}} user',
  },
  bulkTitleRemoveRole: {
    id: 'controlpanels.usersGroups.bulk.titleRemoveRole',
    defaultMessage: 'Remove {{target}} from {{number}} users?',
  },
  bulkTitleRemoveRoleOne: {
    id: 'controlpanels.usersGroups.bulk.titleRemoveRoleOne',
    defaultMessage: 'Remove {{target}} from {{number}} user?',
  },
  bulkConfirmRemoveRole: {
    id: 'controlpanels.usersGroups.bulk.confirmRemoveRole',
    defaultMessage: 'Remove from {{number}} users',
  },
  bulkConfirmRemoveRoleOne: {
    id: 'controlpanels.usersGroups.bulk.confirmRemoveRoleOne',
    defaultMessage: 'Remove from {{number}} user',
  },
  bulkDoneRemoveRole: {
    id: 'controlpanels.usersGroups.bulk.doneRemoveRole',
    defaultMessage: '{{target}} removed from {{number}} users',
  },
  bulkDoneRemoveRoleOne: {
    id: 'controlpanels.usersGroups.bulk.doneRemoveRoleOne',
    defaultMessage: '{{target}} removed from {{number}} user',
  },
  bulkTitleResetPassword: {
    id: 'controlpanels.usersGroups.bulk.titleResetPassword',
    defaultMessage: 'Send a password reset to {{number}} users?',
  },
  bulkTitleResetPasswordOne: {
    id: 'controlpanels.usersGroups.bulk.titleResetPasswordOne',
    defaultMessage: 'Send a password reset to {{number}} user?',
  },
  bulkConfirmResetPassword: {
    id: 'controlpanels.usersGroups.bulk.confirmResetPassword',
    defaultMessage: 'Send to {{number}} users',
  },
  bulkConfirmResetPasswordOne: {
    id: 'controlpanels.usersGroups.bulk.confirmResetPasswordOne',
    defaultMessage: 'Send to {{number}} user',
  },
  bulkDoneResetPassword: {
    id: 'controlpanels.usersGroups.bulk.doneResetPassword',
    defaultMessage: 'Password reset sent to {{number}} users',
  },
  bulkDoneResetPasswordOne: {
    id: 'controlpanels.usersGroups.bulk.doneResetPasswordOne',
    defaultMessage: 'Password reset sent to {{number}} user',
  },
  bulkTitleDeleteUsers: {
    id: 'controlpanels.usersGroups.bulk.titleDeleteUsers',
    defaultMessage: 'Delete {{number}} users?',
  },
  bulkTitleDeleteUsersOne: {
    id: 'controlpanels.usersGroups.bulk.titleDeleteUsersOne',
    defaultMessage: 'Delete {{number}} user?',
  },
  bulkConfirmDeleteUsers: {
    id: 'controlpanels.usersGroups.bulk.confirmDeleteUsers',
    defaultMessage: 'Delete {{number}} users',
  },
  bulkConfirmDeleteUsersOne: {
    id: 'controlpanels.usersGroups.bulk.confirmDeleteUsersOne',
    defaultMessage: 'Delete {{number}} user',
  },
  bulkDoneDeleteUsers: {
    id: 'controlpanels.usersGroups.bulk.doneDeleteUsers',
    defaultMessage: '{{number}} users deleted',
  },
  bulkDoneDeleteUsersOne: {
    id: 'controlpanels.usersGroups.bulk.doneDeleteUsersOne',
    defaultMessage: '{{number}} user deleted',
  },
  bulkTitleDeleteGroups: {
    id: 'controlpanels.usersGroups.bulk.titleDeleteGroups',
    defaultMessage: 'Delete {{number}} groups?',
  },
  bulkTitleDeleteGroupsOne: {
    id: 'controlpanels.usersGroups.bulk.titleDeleteGroupsOne',
    defaultMessage: 'Delete {{number}} group?',
  },
  bulkConfirmDeleteGroups: {
    id: 'controlpanels.usersGroups.bulk.confirmDeleteGroups',
    defaultMessage: 'Delete {{number}} groups',
  },
  bulkConfirmDeleteGroupsOne: {
    id: 'controlpanels.usersGroups.bulk.confirmDeleteGroupsOne',
    defaultMessage: 'Delete {{number}} group',
  },
  bulkDoneDeleteGroups: {
    id: 'controlpanels.usersGroups.bulk.doneDeleteGroups',
    defaultMessage: '{{number}} groups deleted',
  },
  bulkDoneDeleteGroupsOne: {
    id: 'controlpanels.usersGroups.bulk.doneDeleteGroupsOne',
    defaultMessage: '{{number}} group deleted',
  },
  bulkOutcomeSent: {
    id: 'controlpanels.usersGroups.bulk.outcomeSent',
    defaultMessage:
      '{{succeeded}} sent, {{skipped}} skipped, {{failed}} failed',
  },
  bulkOutcomeDeleted: {
    id: 'controlpanels.usersGroups.bulk.outcomeDeleted',
    defaultMessage:
      '{{succeeded}} deleted, {{skipped}} skipped, {{failed}} failed',
  },
  bulkOutcomeHelp: {
    id: 'controlpanels.usersGroups.bulk.outcomeHelp',
    defaultMessage: '{{action}}. The ones below were not changed.',
  },
  bulkOutcomeTarget: {
    id: 'controlpanels.usersGroups.bulk.outcomeTarget',
    defaultMessage: '{{action}}: {{target}}',
  },
  bulkFailedItem: {
    id: 'controlpanels.usersGroups.bulk.failedItem',
    defaultMessage: 'failed. {{reason}}',
  },
  bulkSkippedItem: {
    id: 'controlpanels.usersGroups.bulk.skippedItem',
    defaultMessage: 'skipped, not sent. {{reason}}',
  },
  bulkNotDeleted: {
    id: 'controlpanels.usersGroups.bulk.notDeleted',
    defaultMessage: "{{number}} can't be deleted:",
  },
  bulkAndMore: {
    id: 'controlpanels.usersGroups.bulk.andMore',
    defaultMessage: 'and {{number}} more',
  },
  bulkNameWithId: {
    id: 'controlpanels.usersGroups.bulk.nameWithId',
    defaultMessage: '{{name}} ({{id}})',
  },
  bulkNotUpdated: {
    id: 'controlpanels.usersGroups.bulk.notUpdated',
    defaultMessage: 'Not updated',
  },
  bulkSkippedMark: {
    id: 'controlpanels.usersGroups.bulk.skippedMark',
    defaultMessage: 'Skipped',
  },
  bulkIdleUsers: {
    id: 'controlpanels.usersGroups.bulk.idleUsers',
    defaultMessage: 'Select users to act on several at once.',
  },
  bulkIdleGroups: {
    id: 'controlpanels.usersGroups.bulk.idleGroups',
    defaultMessage: 'Select groups to act on several at once.',
  },
  bulkMore: {
    id: 'controlpanels.usersGroups.bulk.more',
    defaultMessage: 'More…',
  },
  bulkOpen: {
    id: 'controlpanels.usersGroups.bulk.open',
    defaultMessage: '{{action}}…',
  },
  bulkProtected: {
    id: 'controlpanels.usersGroups.bulk.protected',
    defaultMessage:
      '{{names}}: you can\'t change them. Bulk actions skip them and report them as "Skipped".',
  },
  bulkStart: {
    id: 'controlpanels.usersGroups.bulk.start',
    defaultMessage: 'Select',
  },
  bulkStop: {
    id: 'controlpanels.usersGroups.bulk.stop',
    defaultMessage: 'Done',
  },
  matrixMode: {
    id: 'controlpanels.usersGroups.matrix.mode',
    defaultMessage: 'Show',
  },
  matrixModeGroups: {
    id: 'controlpanels.usersGroups.matrix.modeGroups',
    defaultMessage: 'Membership',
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
    defaultMessage: 'Show groups of listed users',
  },
  matrixFilterFirst: {
    id: 'controlpanels.usersGroups.matrix.filterFirst',
    defaultMessage: 'Search users or choose a group',
  },
  matrixFilterFirstHint: {
    id: 'controlpanels.usersGroups.matrix.filterFirstHint',
    defaultMessage:
      "This site has many users or groups, so memberships aren't listed until you search. Type at least 2 characters of a name, username or email, or choose a group.",
  },
  matrixManyGroups: {
    id: 'controlpanels.usersGroups.matrix.manyGroups',
    defaultMessage:
      'Only the groups of the listed users are shown. Search groups to see others.',
  },
  matrixRolesReadOnly: {
    id: 'controlpanels.usersGroups.matrix.rolesReadOnly',
    defaultMessage: 'Not assigned.',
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
  matrixMoreGroups: {
    id: 'controlpanels.usersGroups.matrix.moreGroups',
    defaultMessage: 'Show more groups ({{number}})',
  },
  matrixSearchUsersPlaceholder: {
    id: 'controlpanels.usersGroups.matrix.searchUsersPlaceholder',
    defaultMessage: 'Name or email',
  },
  matrixSearchGroupsPlaceholder: {
    id: 'controlpanels.usersGroups.matrix.searchGroupsPlaceholder',
    defaultMessage: 'Group name',
  },
  matrixFilterByGroup: {
    id: 'controlpanels.usersGroups.matrix.filterByGroup',
    defaultMessage: 'Filter users by group',
  },
  matrixAllUsers: {
    id: 'controlpanels.usersGroups.matrix.allUsers',
    defaultMessage: 'All users',
  },
  matrixTypeToFind: {
    id: 'controlpanels.usersGroups.matrix.typeToFind',
    defaultMessage: 'Type to find a group: there are too many to list.',
  },
  matrixSize: {
    id: 'controlpanels.usersGroups.matrix.size',
    defaultMessage: '{{users}} users × {{groups}} groups',
  },
  matrixSizeRoles: {
    id: 'controlpanels.usersGroups.matrix.sizeRoles',
    defaultMessage: '{{users}} users × {{roles}} roles · read-only',
  },
  matrixKeys: {
    id: 'controlpanels.usersGroups.matrix.keys',
    defaultMessage: 'Arrows move · Space toggles · Changes save right away',
  },
  matrixColumnListed: {
    id: 'controlpanels.usersGroups.matrix.columnListed',
    defaultMessage: '{{group}} · {{number}} users listed',
  },
  matrixOpenGroup: {
    id: 'controlpanels.usersGroups.matrix.openGroup',
    defaultMessage: 'Open group',
  },
  matrixCellLocked: {
    id: 'controlpanels.usersGroups.matrix.cellLocked',
    defaultMessage: '{{row}} in {{column}}: not a member, locked.',
  },
  matrixCellLockedMember: {
    id: 'controlpanels.usersGroups.matrix.cellLockedMember',
    defaultMessage: '{{row}} in {{column}}: member, locked.',
  },
  matrixCell: {
    id: 'controlpanels.usersGroups.matrix.cell',
    defaultMessage: '{{row}} · {{column}}:',
  },
  matrixLegend: {
    id: 'controlpanels.usersGroups.matrix.legend',
    defaultMessage: 'Legend',
  },
  matrixLegendMember: {
    id: 'controlpanels.usersGroups.matrix.legendMember',
    defaultMessage: 'Member',
  },
  matrixLegendNotMember: {
    id: 'controlpanels.usersGroups.matrix.legendNotMember',
    defaultMessage: 'Not a member',
  },
  matrixLegendNested: {
    id: 'controlpanels.usersGroups.matrix.legendNested',
    defaultMessage: 'Member through another group',
  },
  matrixLegendLocked: {
    id: 'controlpanels.usersGroups.matrix.legendLocked',
    defaultMessage: 'Locked, reason below the table',
  },
  matrixLegendSaving: {
    id: 'controlpanels.usersGroups.matrix.legendSaving',
    defaultMessage: 'Saving',
  },
  matrixLegendFailed: {
    id: 'controlpanels.usersGroups.matrix.legendFailed',
    defaultMessage: 'Not saved',
  },
  matrixLegendDirect: {
    id: 'controlpanels.usersGroups.matrix.legendDirect',
    defaultMessage: 'Direct',
  },
  matrixLegendInherited: {
    id: 'controlpanels.usersGroups.matrix.legendInherited',
    defaultMessage: 'Inherited from a group (maybe also direct)',
  },
  matrixLegendNotAssigned: {
    id: 'controlpanels.usersGroups.matrix.legendNotAssigned',
    defaultMessage: 'Not assigned',
  },
  matrixFailed: {
    id: 'controlpanels.usersGroups.matrix.failed',
    defaultMessage: "{{number}} changes weren't saved",
  },
  matrixFailedOne: {
    id: 'controlpanels.usersGroups.matrix.failedOne',
    defaultMessage: "{{number}} change wasn't saved",
  },
  matrixFailedHelp: {
    id: 'controlpanels.usersGroups.matrix.failedHelp',
    defaultMessage: 'These are back as they were.',
  },
  matrixRolesTitle: {
    id: 'controlpanels.usersGroups.matrix.rolesTitle',
    defaultMessage: 'Roles are read-only here for now',
  },
  matrixRolesHelp: {
    id: 'controlpanels.usersGroups.matrix.rolesHelp',
    defaultMessage:
      "This site can't yet tell a role given directly from the same role coming from a group, so changing roles in bulk could remove access by mistake. Change a user's roles in their sheet.",
  },
  matrixMoreUsers: {
    id: 'controlpanels.usersGroups.matrix.moreUsers',
    defaultMessage: 'Show more users',
  },
  matrixAddHelp: {
    id: 'controlpanels.usersGroups.matrix.addHelp',
    defaultMessage: 'They will get these roles: {{roles}}.',
  },
  matrixRemoveHelp: {
    id: 'controlpanels.usersGroups.matrix.removeHelp',
    defaultMessage:
      'They lose these roles unless they have them another way: {{roles}}.',
  },
  matrixChooseUser: {
    id: 'controlpanels.usersGroups.matrix.chooseUser',
    defaultMessage: 'Choose a user to see their groups and roles.',
  },
  matrixChooseOther: {
    id: 'controlpanels.usersGroups.matrix.chooseOther',
    defaultMessage: 'Choose another user',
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
      "Create many users at once from a CSV file. You'll check every row before anything is created.",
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
    defaultMessage: 'Download a template CSV',
  },
  csvChoose: {
    id: 'controlpanels.usersGroups.csv.choose',
    defaultMessage: 'Choose file…',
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
  csvCleaned: {
    id: 'controlpanels.usersGroups.csv.cleaned',
    defaultMessage:
      'From an export? Roles and groups that users only get from their groups are left out: they come with the group.',
  },
  csvIgnoredColumns: {
    id: 'controlpanels.usersGroups.csv.ignoredColumns',
    defaultMessage: 'These columns are ignored: {{columns}}.',
  },
  csvColumnLine: {
    id: 'controlpanels.usersGroups.csv.columnLine',
    defaultMessage: 'Row',
  },
  csvColumnCheck: {
    id: 'controlpanels.usersGroups.csv.columnCheck',
    defaultMessage: 'Status',
  },
  csvReady: {
    id: 'controlpanels.usersGroups.csv.ready',
    defaultMessage: 'Ready',
  },
  csvBlocked: {
    id: 'controlpanels.usersGroups.csv.blocked',
    defaultMessage: 'Error',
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
    defaultMessage: 'The same user as in row {{line}}',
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
    defaultMessage: 'Create {{number}} users',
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
    defaultMessage:
      '{{created}} created, {{failed}} failed, {{waiting}} not imported',
  },
  csvMissingGroups: {
    id: 'controlpanels.usersGroups.csv.missingGroups',
    defaultMessage: "Some of the created users weren't added to every group",
  },
  csvRowName: {
    id: 'controlpanels.usersGroups.csv.rowName',
    defaultMessage: 'Row {{line}} ({{name}})',
  },
  csvClose: {
    id: 'controlpanels.usersGroups.csv.close',
    defaultMessage: 'Close',
  },
  csvStep: {
    id: 'controlpanels.usersGroups.csv.step',
    defaultMessage: 'Step {{step}} of 3',
  },
  csvDrop: {
    id: 'controlpanels.usersGroups.csv.drop',
    defaultMessage: 'Drop a CSV file here',
  },
  csvOr: {
    id: 'controlpanels.usersGroups.csv.or',
    defaultMessage: 'or',
  },
  csvCheckTitle: {
    id: 'controlpanels.usersGroups.csv.checkTitle',
    defaultMessage: 'Check the rows',
  },
  csvRowCount: {
    id: 'controlpanels.usersGroups.csv.rowCount',
    defaultMessage: '{{number}} rows',
  },
  csvRowCountOne: {
    id: 'controlpanels.usersGroups.csv.rowCountOne',
    defaultMessage: '{{number}} row',
  },
  csvAllReady: {
    id: 'controlpanels.usersGroups.csv.allReady',
    defaultMessage: 'Rows ready: {{ready}}',
  },
  csvSomeReady: {
    id: 'controlpanels.usersGroups.csv.someReady',
    defaultMessage: 'Rows ready: {{ready}}. Left out: {{blocked}}',
  },
  csvPreviewHelp: {
    id: 'controlpanels.usersGroups.csv.previewHelp',
    defaultMessage:
      'Rows with an error are not imported: fix them in the file and import them later. Rows with a warning are imported without the part named.',
  },
  csvShow: {
    id: 'controlpanels.usersGroups.csv.show',
    defaultMessage: 'Rows to show',
  },
  csvShowAll: {
    id: 'controlpanels.usersGroups.csv.showAll',
    defaultMessage: 'All {{number}}',
  },
  csvShowProblems: {
    id: 'controlpanels.usersGroups.csv.showProblems',
    defaultMessage: 'Problems {{number}}',
  },
  csvMoreRows: {
    id: 'controlpanels.usersGroups.csv.moreRows',
    defaultMessage: 'Show more rows ({{number}})',
  },
  csvWarning: {
    id: 'controlpanels.usersGroups.csv.warning',
    defaultMessage: 'Warning',
  },
  csvChecked: {
    id: 'controlpanels.usersGroups.csv.checked',
    defaultMessage:
      'Checked here: required fields, email format, duplicates in the file, roles and groups you can assign.',
  },
  csvCheckedMany: {
    id: 'controlpanels.usersGroups.csv.checkedMany',
    defaultMessage:
      'Usernames already on the site are only found when importing.',
  },
  csvBack: {
    id: 'controlpanels.usersGroups.csv.back',
    defaultMessage: 'Back',
  },
  csvConfirmOne: {
    id: 'controlpanels.usersGroups.csv.confirmOne',
    defaultMessage: 'Create {{number}} user',
  },
  csvResultAll: {
    id: 'controlpanels.usersGroups.csv.resultAll',
    defaultMessage: '{{number}} users created',
  },
  csvResultAllOne: {
    id: 'controlpanels.usersGroups.csv.resultAllOne',
    defaultMessage: '{{number}} user created',
  },
  csvResultPartial: {
    id: 'controlpanels.usersGroups.csv.resultPartial',
    defaultMessage: 'Not every user was created',
  },
  csvStopped: {
    id: 'controlpanels.usersGroups.csv.stopped',
    defaultMessage:
      'The import stopped there. Rows not imported yet: {{rows}}.',
  },
  csvRetry: {
    id: 'controlpanels.usersGroups.csv.retry',
    defaultMessage: 'Retry remaining rows ({{number}})',
  },
  csvNotAddedTo: {
    id: 'controlpanels.usersGroups.csv.notAddedTo',
    defaultMessage: 'not added to {{groups}}',
  },
  csvDownloadRest: {
    id: 'controlpanels.usersGroups.csv.downloadRest',
    defaultMessage: 'Download the rows not created (CSV)',
  },
  csvShowNew: {
    id: 'controlpanels.usersGroups.csv.showNew',
    defaultMessage: 'Show the {{number}} new users',
  },
  csvShowNewOne: {
    id: 'controlpanels.usersGroups.csv.showNewOne',
    defaultMessage: 'Show the new user',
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
  lastManager: messages.reasonLastManager,
};

/** Why the panel left an item out of a bulk change. */
export const SKIP_REASON_MESSAGES: Record<SkipReason, Message> = {
  protected: messages.skipProtected,
  self: messages.skipSelf,
  ownAccess: messages.skipOwnAccess,
  lastManager: messages.skipLastManager,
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

/** A text for one, and for any other number. */
export interface Counted {
  one: Message;
  other: Message;
}

/** The message for a number of things, shown as `{{number}}`. */
export const counted = (number: number, { one, other }: Counted): Message =>
  number === 1 ? one : other;
