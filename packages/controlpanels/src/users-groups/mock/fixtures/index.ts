import type { UsersGroupsMockData } from '../createMockDriver';
import type { RoleInfo, UserSchema } from '../../types';
import { toRoleInfos, toUserSchema } from '../../restapi/usersGroupsService';
import type { UserSchemaResponse } from '../../restapi/usersGroupsService';
import { groups } from './groups';
import rolesResponse from './roles.json';
import { settings } from './settings';
import userSchemaResponse from './userschema.json';
import { users } from './users';

// `roles.json` and `userschema.json` were captured from a Plone 6.2.3 site
// (`@roles`, `@userschema`) and are mapped like the real answers; the users
// and groups are hand-written (see their files).

const roles: RoleInfo[] = toRoleInfos(rolesResponse);
const userSchema: UserSchema = toUserSchema(
  userSchemaResponse as unknown as UserSchemaResponse,
);

export const mockData: UsersGroupsMockData = {
  roles,
  userSchema,
  settings,
  users,
  groups,
};
