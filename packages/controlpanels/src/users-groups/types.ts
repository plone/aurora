/** A global role the site offers (`@roles`), pseudo-roles excluded. */
export interface RoleInfo {
  id: string;
  title: string;
}

/** The logged-in user, known before the panel mounts. Required by the screens. */
export interface Viewer {
  id: string;
  /** Effective global roles (direct and from groups), pseudo-roles excluded. */
  roles: string[];
  /** All the groups the viewer is in, also through other groups. */
  groups: string[];
  /**
   * The site's Managers, for a viewer who isn't one of its users (Plone's own
   * `admin`): only they could take the last one away. Left out when it isn't
   * known. The screens fill it in.
   */
  siteManagers?: Viewer[];
}

export interface UsersGroupsSettings {
  /** `many_users`: list users only after a search. */
  manyUsers: boolean;
  /** `many_groups`: list groups only after a search. */
  manyGroups: boolean;
  /** `use_email_as_login`: no username field. */
  useEmailAsLogin: boolean;
  /** `enable_user_pwd_choice`. */
  enableUserPwdChoice: boolean;
  /** `enable_user_folders`: users have personal folders, so deleting a user can delete theirs. */
  userFolders: boolean;
}

export interface UserSchemaField {
  name: string;
  title: string;
  description?: string;
  required: boolean;
  /** JSON schema `type`. */
  type: string;
  /** zope.schema factory, e.g. `Email`, `URL`, `Image`. */
  factory?: string;
  widget?: string;
  choices?: Array<{ value: string; title: string }>;
  /** The field's raw JSON schema. */
  schema: Record<string, unknown>;
}

export interface UserSchema {
  fieldsets: Array<{ id: string; title: string; fields: string[] }>;
  fields: Record<string, UserSchemaField>;
}

export interface GroupRef {
  id: string;
  title: string;
}

/** One of a user's effective roles, and where it comes from. */
export interface RoleAssignment {
  role: string;
  /** Assigned to the user. Without `exactRoles`: only when no group of the user gives it. */
  direct: boolean;
  /** The user's groups that give it (narrowed to the groups that hold it themselves when `splitRoles` gets the index). */
  inheritedFrom: GroupRef[];
  /** Inherited and, without `exactRoles`, maybe also direct: shown read-only. */
  uncertain: boolean;
  /**
   * Inherited from a source Plone doesn't report (e.g. `AuthenticatedUsers`,
   * plone/plone.restapi#2106): "inherited, source not reported", read-only,
   * never saved as a direct role.
   */
  sourceNotReported: boolean;
}

/** A group a user is in, directly or through another group. */
export interface GroupMembership extends GroupRef {
  nested: boolean;
  /** The group of the user's through which they're in this one. */
  via?: GroupRef;
}

export interface UserSummary {
  id: string;
  username: string;
  fullname: string;
  email: string;
  roles: RoleAssignment[];
  /**
   * `false` when the groups' roles weren't loaded (lists with many groups):
   * `roles` are then the effective roles, all `direct: false`, `inheritedFrom: []`,
   * `uncertain: true`; screens show them without the direct/inherited split.
   */
  rolesResolved: boolean;
  /**
   * Every group the user is in, also through other groups; `AuthenticatedUsers`
   * left out. With many groups in lists, `title` is the id (plone/plone.restapi#2104).
   */
  groups: GroupRef[];
}

export interface UserDetails extends UserSummary {
  /** The other `@userschema` values (home_page, description, location, portrait, ...). */
  properties: Record<string, unknown>;
  /** Plone's own `admin`, from outside the site: no user list has them. */
  isOutsideSite?: boolean;
}

export interface GroupSummary {
  id: string;
  title: string;
  description: string;
  email: string;
  /** Roles as Plone reports them: the group's own and its parent groups'. Pseudo-roles removed. */
  roles: string[];
  /** Direct members; unknown in a `query` search result. */
  memberCount?: number;
  /** `AuthenticatedUsers`: members managed by Plone, roles not reported, can't be deleted. */
  isSpecial: boolean;
}

export interface PrincipalRef {
  id: string;
  title: string;
  type: 'user' | 'group';
}

export interface GroupDetails extends GroupSummary {
  memberCount: number;
  /** The first page of direct members, users and groups. */
  members: PrincipalRef[];
  mayHaveMoreMembers: boolean;
}

/** A group in the graph of groups (`listGroupGraph`), the input of `buildGroupIndex`. */
export interface GroupNode {
  id: string;
  title: string;
  /** As Plone reports them (own and parents'), pseudo-roles removed. */
  roles: string[];
  /** Direct members that are groups. */
  memberGroups: string[];
  memberCount: number;
  isSpecial: boolean;
}

export interface UserQuery {
  search?: string;
  groups?: string[];
  limit?: number;
}

export interface GroupQuery {
  search?: string;
  limit?: number;
}

export interface PrincipalPage<T> {
  items: T[];
  mayHaveMore: boolean;
}

export interface NewUser {
  /** Left out with email as login. */
  username?: string;
  email: string;
  fullname?: string;
  /** "Set password now" (`setPassword`); otherwise a reset link is sent. */
  password?: string;
  sendPasswordReset: boolean;
  roles: string[];
  /** Added after creation, one `PATCH @groups` each (`POST @users` ignores them). */
  groups: string[];
  properties?: Record<string, unknown>;
}

export interface UserChanges {
  /** Changed `@userschema` values only (email and fullname included). */
  properties?: Record<string, unknown>;
  /** Intended direct-role changes; the mapping turns them into a safe patch (`rolePatch`). */
  roles?: Record<string, boolean>;
}

export interface NewGroup {
  id: string;
  title: string;
  description?: string;
  email?: string;
  roles: string[];
}

export interface GroupChanges {
  title?: string;
  description?: string;
  email?: string;
  /** The group's intended own roles; parents' roles are never saved as its own (`groupRolesToSave`). */
  roles?: string[];
}

/** Principal (or group, for a user) id -> member (`true`) or not (`false`). */
export type MembershipChanges = Record<string, boolean>;

/** Why the panel left an item out before sending (never decided from Plone's answers). */
export type SkipReason =
  | 'protected'
  | 'self'
  /** The viewer would lose their own access. */
  | 'ownAccess'
  /** The site would have no Manager left. */
  | 'lastManager'
  /** Already as asked. */
  | 'unchanged'
  /** The role or membership to take away comes from another group. */
  | 'inherited'
  | 'noEmail';

/** An item Plone refused or that failed: the screens show `failureMessage(status)`, and `details` under "Details". */
export interface BulkFailure {
  id: string;
  status?: number;
  /** Plone's message (English), query strings removed. */
  details: string;
  /** Plone answered with a success but didn't apply the change (e.g. an unknown group ignored). `status` is then undefined too, so this tells it from a network error. */
  kind?: 'notApplied' | 'partiallyCleared';
  /**
   * With `kind: 'partiallyCleared'` (`deleteUsers` and `deleteGroups`): what
   * was already taken from the user or group before a later step failed, so
   * they are not deleted but no longer have these roles and groups.
   */
  cleared?: { roles: boolean; groups: string[] };
}

/** What happened to each item of a bulk change. The driver fills `succeeded` and `failed`; `skipped` is added by the screens. */
export interface BulkResult {
  succeeded: string[];
  failed: BulkFailure[];
  skipped: Array<{ id: string; reason: SkipReason }>;
}

export interface UpdateGroupResult {
  /** The group as read again after saving. */
  group: GroupSummary;
  /** Changes Plone answered with success but didn't apply (plone/plone.restapi#2105). */
  notSaved: Array<'title' | 'description' | 'email' | 'roles'>;
}

export interface CreateUserResult {
  user: UserDetails;
  /** The requested groups, added after the user was created: per group. */
  memberships: BulkResult;
  /**
   * The user was created, but reading them again failed: `user` is then what
   * the request said (roles and groups unresolved). The screens say so, and
   * don't offer to create the user again.
   */
  warning?: { kind: 'notReread'; status?: number; details: string };
}

/** A user in a CSV file to import. */
export interface CsvUserRow {
  line: number;
  username?: string;
  email?: string;
  fullname?: string;
  roles: string[];
  groups: string[];
  properties: Record<string, string>;
}

/** Why Plone refused a file. */
export interface CsvProblem {
  line: number | null;
  column?: string;
  message: string;
  blocking: boolean;
}

export interface ImportResult {
  /** One for each user of the file, in its order. Empty when Plone refused the whole file. */
  rows: Array<{ line: number; userId?: string; error?: string }>;
  /** Why Plone refused the whole file: then no user was created. */
  validationErrors: CsvProblem[];
  /** By group: whether the new users could be added to it. */
  groups: BulkResult;
}
