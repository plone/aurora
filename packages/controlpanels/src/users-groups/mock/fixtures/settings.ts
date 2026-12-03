import type { UsersGroupsSettings } from '../../types';

// From the captured `@controlpanels/usergroup` and `security` of a Plone 6.2
// site: everything off.
export const settings: UsersGroupsSettings = {
  manyUsers: false,
  manyGroups: false,
  useEmailAsLogin: false,
  enableUserPwdChoice: false,
  userFolders: false,
};
