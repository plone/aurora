import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import type {
  BulkResult,
  CreateUserResult,
  GroupChanges,
  GroupDetails,
  GroupNode,
  GroupQuery,
  GroupSummary,
  ImportResult,
  MembershipChanges,
  NewGroup,
  NewUser,
  PrincipalPage,
  RoleInfo,
  UpdateGroupResult,
  UserChanges,
  UserDetails,
  UserQuery,
  UserSchema,
  UserSummary,
  UsersGroupsSettings,
} from './types';

/**
 * What a driver's backend supports beyond the basics. The screens hide or
 * disable, with an explanation, whatever a driver can't do yet.
 */
export interface UsersGroupsCapabilities {
  /** `resetPassword` and `resetPasswords` are available. */
  passwordReset: boolean;
  /** `createUser` accepts `password` ("Set password now"). */
  setPassword: boolean;
  /** `deleteUsers` honours `deleteLocalRoles` and `deleteMemberAreas`. */
  localRolesCleanup: boolean;
  /** The backend tells direct roles apart (plone.restapi upstream fix; off today). */
  exactRoles: boolean;
  /** `exportUsersCsv` is available. */
  csvExport: boolean;
  /** `importUsersCsv` is available. */
  csvImport: boolean;
  /** Groups may be added to and removed from groups. Nesting is always shown. */
  nestedGroups: boolean;
}

/** A driver's capabilities when its backend only does the basics. */
export const NO_CAPABILITIES: UsersGroupsCapabilities = {
  passwordReset: false,
  setPassword: false,
  localRolesCleanup: false,
  exactRoles: false,
  csvExport: false,
  csvImport: false,
  nestedGroups: false,
};

/**
 * How the users and groups control panel reads and writes its data.
 *
 * The screens never call a backend themselves: every app passes a driver
 * that reads and writes through its own access to the backend, and tests and
 * stories use the mock driver. For plone.restapi,
 * `createUsersGroupsRestApiDriver` is that driver: Aurora runs it on the
 * server, Volto in the browser. Methods marked optional exist only when the
 * matching capability is on. The viewer is not in the driver: the app passes
 * it to the screens.
 */
export interface UsersGroupsDriver {
  capabilities: UsersGroupsCapabilities;

  getSettings(): Promise<UsersGroupsSettings>;
  listRoles(): Promise<RoleInfo[]>;
  getUserSchema(): Promise<UserSchema>;

  searchUsers(query: UserQuery): Promise<PrincipalPage<UserSummary>>;
  getUser(id: string): Promise<UserDetails>;
  createUser(user: NewUser): Promise<CreateUserResult>;
  updateUser(id: string, changes: UserChanges): Promise<void>;
  /** One user, many groups: one change per group, at most 4 at a time. */
  changeMemberships(
    userId: string,
    changes: MembershipChanges,
  ): Promise<BulkResult>;
  setUsersRoles(
    ids: string[],
    roles: Record<string, boolean>,
  ): Promise<BulkResult>;
  /**
   * `deleteLocalRoles` defaults to true, `deleteMemberAreas` to false; both are
   * always sent. Plone keeps a deleted user's direct global roles and group
   * memberships, and a user created later with the same id gets them back
   * (plone/plone.restapi#2108), so a driver first takes them off the user,
   * and doesn't delete the user if that fails. If a later step fails after
   * something was taken off, the item is `failed` with `kind:
   * 'partiallyCleared'` and `cleared` says what.
   */
  deleteUsers(
    ids: string[],
    options?: { deleteLocalRoles?: boolean; deleteMemberAreas?: boolean },
  ): Promise<BulkResult>;
  resetPassword?(id: string): Promise<void>;
  resetPasswords?(ids: string[]): Promise<BulkResult>;

  searchGroups(query: GroupQuery): Promise<PrincipalPage<GroupSummary>>;
  getGroup(
    id: string,
    options?: { membersLimit?: number },
  ): Promise<GroupDetails>;
  /** Every group with its member groups, for `buildGroupIndex`. */
  listGroupGraph(): Promise<GroupNode[]>;
  createGroup(group: NewGroup): Promise<GroupSummary>;
  /** Saves, then reads the group again and reports what didn't stick. */
  updateGroup(id: string, changes: GroupChanges): Promise<UpdateGroupResult>;
  /**
   * Plone keeps a deleted group's id in the groups it was a member of, and a
   * group created later with the same id gets their roles, so a driver first
   * takes it out of them, with the same failures as `deleteUsers`.
   */
  deleteGroups(ids: string[]): Promise<BulkResult>;
  /** One group, many principals, in one change. */
  changeMembers(groupId: string, changes: MembershipChanges): Promise<void>;

  /** Every user, as Plone exports them: with inherited roles and groups. */
  exportUsersCsv?(): Promise<Blob>;
  /**
   * Creates the users of the file, then adds them to its groups. A user who
   * can't be created doesn't stop the others.
   */
  importUsersCsv?(file: Blob): Promise<ImportResult>;
}

const UsersGroupsDriverContext = createContext<UsersGroupsDriver | null>(null);

export function UsersGroupsDriverProvider({
  driver,
  children,
}: {
  driver: UsersGroupsDriver;
  children?: ReactNode;
}) {
  return (
    <UsersGroupsDriverContext.Provider value={driver}>
      {children}
    </UsersGroupsDriverContext.Provider>
  );
}

/** The driver of the closest `UsersGroupsDriverProvider`. */
export function useUsersGroupsDriver(): UsersGroupsDriver {
  const driver = useContext(UsersGroupsDriverContext);
  if (!driver) {
    throw new Error(
      'useUsersGroupsDriver must be used inside a UsersGroupsDriverProvider',
    );
  }
  return driver;
}
