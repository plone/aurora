import { NO_CAPABILITIES, type UsersGroupsCapabilities } from '../driver';
import { AUTHENTICATED_USERS } from '../groupGraph';
import { isPseudoRole, splitRoles } from '../roles';
import type {
  BulkFailure,
  BulkResult,
  CsvProblem,
  GroupChanges,
  GroupNode,
  GroupRef,
  GroupSummary,
  PrincipalPage,
  RoleInfo,
  UpdateGroupResult,
  UserDetails,
  UserSchema,
  UserSchemaField,
  UserSummary,
  UsersGroupsSettings,
} from '../types';
import {
  SITE_TYPE,
  type RestApiBackend,
} from '../../shared/restapi/detectRestApi';
import { errorMessage, statusOf } from '../../shared/restapi/request';
import type { SettleAllResult } from '../../shared/settleAll';

/** What the users and groups driver needs to know of the backend. */
export type UsersGroupsBackend = Pick<
  RestApiBackend,
  'siteType' | 'directRoles'
>;

/** What the backend supports, from what `detectRestApi` found. */
export function toUsersGroupsCapabilities(
  backend: UsersGroupsBackend,
): UsersGroupsCapabilities {
  if ((backend.siteType ?? SITE_TYPE) !== SITE_TYPE) {
    return { ...NO_CAPABILITIES, exactRoles: backend.directRoles };
  }
  return {
    ...NO_CAPABILITIES,
    passwordReset: true,
    setPassword: true,
    localRolesCleanup: true,
    nestedGroups: true,
    exactRoles: backend.directRoles,
    csvExport: true,
    csvImport: true,
  };
}

export interface UserResponse {
  '@id': string;
  id: string;
  username: string;
  roles: string[];
  fullname?: string | null;
  email?: string | null;
  groups?: {
    items_total: number;
    items: Array<{ id: string; title: string }>;
  };
  [property: string]: unknown;
}

/** The answer of `POST @users` with a file: a user or an error for each row. */
export interface UsersImportResponse {
  items: Array<{ id?: string; error?: { message?: string } }>;
}

/** The answer when a row lacks something: then Plone creates no user. */
interface UsersRefusedResponse {
  error: { errors: Array<{ field?: string; message: string }> };
}

/** Each problem once: Plone doesn't say in which row it is. */
export function toCsvProblems(body: unknown): CsvProblem[] | undefined {
  const errors = (body as UsersRefusedResponse | undefined)?.error?.errors;
  if (!Array.isArray(errors)) return undefined;
  const seen = new Map(errors.map((error) => [error.message, error]));
  return [...seen.values()].map(({ field, message }) => ({
    line: null,
    column: field,
    message,
    blocking: true,
  }));
}

export interface UsersListResponse {
  items: UserResponse[];
  items_total: number;
}

export interface GroupResponse {
  '@id': string;
  id: string;
  groupname: string;
  title: string | null;
  description: string | null;
  email: string | null;
  roles: string[];
  members?: { items_total: number; items: string[] };
}

export interface UserSchemaResponse {
  fieldsets: Array<{ id: string; title: string; fields: string[] }>;
  properties: Record<string, Record<string, unknown>>;
  required?: string[];
}

/** The settings of the users and groups control panels (`@controlpanels/usergroup` and `security`). */
export function toSettings(
  usergroup: { data: Record<string, unknown> },
  security: { data: Record<string, unknown> },
): UsersGroupsSettings {
  return {
    manyUsers: usergroup.data.many_users === true,
    manyGroups: usergroup.data.many_groups === true,
    useEmailAsLogin: security.data.use_email_as_login === true,
    enableUserPwdChoice: security.data.enable_user_pwd_choice === true,
    userFolders: security.data.enable_user_folders === true,
  };
}

/** The roles of `@roles`, pseudo-roles dropped. */
export function toRoleInfos(
  items: Array<{ id: string; title?: string }>,
): RoleInfo[] {
  return items
    .filter((item) => !isPseudoRole(item.id))
    .map((item) => ({ id: item.id, title: item.title || item.id }));
}

/** The user schema of `@userschema`. */
export function toUserSchema(raw: UserSchemaResponse): UserSchema {
  const required = new Set(raw.required ?? []);
  const fields: Record<string, UserSchemaField> = {};
  for (const [name, schema] of Object.entries(raw.properties)) {
    const enumValues = schema.enum as string[] | undefined;
    const enumNames = schema.enumNames as string[] | undefined;
    fields[name] = {
      name,
      title: (schema.title as string | undefined) ?? name,
      ...(schema.description
        ? { description: schema.description as string }
        : {}),
      required: required.has(name),
      type: (schema.type as string | undefined) ?? 'string',
      ...(schema.factory ? { factory: schema.factory as string } : {}),
      ...(schema.widget ? { widget: schema.widget as string } : {}),
      ...(enumValues
        ? {
            choices: enumValues.map((value, i) => ({
              value,
              title: enumNames?.[i] ?? value,
            })),
          }
        : {}),
      schema,
    };
  }
  return {
    fieldsets: raw.fieldsets.map(({ id, title, fields: names }) => ({
      id,
      title,
      fields: [...names],
    })),
    fields,
  };
}

/** The ids of the groups a user is in (also through other groups), `AuthenticatedUsers` left out. */
export function userGroupIds(user: UserResponse): string[] {
  return (user.groups?.items ?? [])
    .map((group) => group.id)
    .filter((id) => id !== AUTHENTICATED_USERS);
}

type GroupInfo = ReadonlyMap<string, { title: string; roles: string[] }>;

/**
 * `groups` undefined means the groups' roles weren't loaded (lists with many
 * groups): ids stand as titles and the roles aren't split.
 */
export function toUserSummary(
  user: UserResponse,
  groups: GroupInfo | undefined,
): UserSummary {
  const ids = userGroupIds(user);
  // Plone puts the group id where the title should be
  // (plone/plone.restapi#2104): the titles come from the groups themselves.
  const refs: GroupRef[] = ids.map((id) => ({
    id,
    title: groups?.get(id)?.title || id,
  }));
  const base = {
    id: user.id,
    username: user.username,
    fullname: user.fullname ?? '',
    email: user.email ?? '',
    groups: refs,
  };
  if (!groups) {
    return {
      ...base,
      roles: splitRoles(user.roles, [], { unresolved: true }),
      rolesResolved: false,
    };
  }
  return {
    ...base,
    roles: splitRoles(
      user.roles,
      refs.map((ref) => ({ ...ref, roles: groups.get(ref.id)?.roles ?? [] })),
    ),
    rolesResolved: true,
  };
}

const NOT_PROPERTIES = [
  '@id',
  'id',
  'username',
  'roles',
  'groups',
  'fullname',
  'email',
];

/** A user with the rest of their `@userschema` values. */
export function toUserDetails(
  user: UserResponse,
  groups: GroupInfo,
): UserDetails {
  return {
    ...toUserSummary(user, groups),
    properties: Object.fromEntries(
      Object.entries(user).filter(([key]) => !NOT_PROPERTIES.includes(key)),
    ),
    // Plone reports the groups of every user of the site (at least
    // `AuthenticatedUsers`), and none at all for its own `admin`.
    ...(user.groups ? {} : { isOutsideSite: true }),
  };
}

const rolesOf = (group: GroupResponse) =>
  group.roles.filter((role) => !isPseudoRole(role));

/** A group, as the screens list it. */
export function toGroupSummary(group: GroupResponse): GroupSummary {
  return {
    id: group.id,
    title: group.title ?? group.id,
    description: group.description ?? '',
    email: group.email ?? '',
    roles: rolesOf(group),
    ...(group.members ? { memberCount: group.members.items_total } : {}),
    isSpecial: group.id === AUTHENTICATED_USERS,
  };
}

/** A group in the graph of groups: its member groups only, `groupIds` being every group. */
export function toGroupNode(
  group: GroupResponse,
  groupIds: ReadonlySet<string>,
): GroupNode {
  return {
    id: group.id,
    title: group.title ?? group.id,
    roles: rolesOf(group),
    memberGroups: (group.members?.items ?? []).filter((id) => groupIds.has(id)),
    memberCount: group.members?.items_total ?? 0,
    isSpecial: group.id === AUTHENTICATED_USERS,
  };
}

/**
 * A refused or failed item, with its status and Plone's message as details.
 * Never classified by the message: Plone answers some permission refusals
 * with 400.
 */
export function toBulkFailure(id: string, error: unknown): BulkFailure {
  return { id, status: statusOf(error), details: errorMessage(error, '') };
}

/**
 * What `settleAll` did, as a `BulkResult`. Every failure is `failed`: the
 * panel decides what to skip before sending, so `skipped` is always empty.
 */
export function toBulkResult<T>(
  settled: SettleAllResult<T, unknown>,
  idOf: (item: T) => string,
): BulkResult {
  return {
    succeeded: settled.succeeded.map(({ item }) => idOf(item)),
    failed: settled.failed.map(({ item, error }) =>
      toBulkFailure(idOf(item), error),
    ),
    skipped: [],
  };
}

/**
 * A page of groups for a search. With `filter`, the groups are filtered here
 * (case-insensitive substring of id, title or email) because `?query=` only
 * matches ids and ignores `limit` (plone/plone.restapi#2103). Sorted by
 * title, `AuthenticatedUsers` first.
 */
export function toGroupPage(
  groups: readonly GroupSummary[],
  search: string | undefined,
  limit: number,
  filter: boolean,
): PrincipalPage<GroupSummary> {
  const needle = search?.toLowerCase();
  const found =
    needle && filter
      ? groups.filter((group) =>
          [group.id, group.title, group.email].some((text) =>
            text.toLowerCase().includes(needle),
          ),
        )
      : [...groups];
  found.sort(
    (a, b) =>
      Number(b.isSpecial) - Number(a.isSpecial) ||
      a.title.localeCompare(b.title),
  );
  return { items: found.slice(0, limit), mayHaveMore: found.length > limit };
}

/**
 * What `updateGroup` sent that the group, read again, doesn't have:
 * plone.restapi ignores an empty email and still answers 204
 * (plone/plone.restapi#2105). `rolesToSave` are the own roles sent,
 * `removedOwnRoles` the own roles that should be gone.
 */
export function groupNotSaved(
  changes: GroupChanges,
  group: GroupSummary,
  roles?: {
    rolesToSave: readonly string[];
    removedOwnRoles: readonly string[];
  },
): UpdateGroupResult['notSaved'] {
  const notSaved: UpdateGroupResult['notSaved'] = [];
  if (changes.title !== undefined && group.title !== changes.title) {
    notSaved.push('title');
  }
  if (
    changes.description !== undefined &&
    group.description !== changes.description
  ) {
    notSaved.push('description');
  }
  if (changes.email !== undefined && group.email !== changes.email) {
    notSaved.push('email');
  }
  if (
    roles &&
    (roles.rolesToSave.some((role) => !group.roles.includes(role)) ||
      roles.removedOwnRoles.some((role) => group.roles.includes(role)))
  ) {
    notSaved.push('roles');
  }
  return notSaved;
}
