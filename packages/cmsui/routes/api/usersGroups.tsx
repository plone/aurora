import {
  data,
  RouterContextProvider,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
} from 'react-router';
import { ploneClientContext } from '@plone/react-router/context';
import { requireAuthCookie } from '@plone/react-router';
import {
  errorMessage,
  type GroupChanges,
  type MembershipChanges,
  type NewGroup,
  type NewUser,
  type UserChanges,
  type UsersGroupsDriver,
} from '@plone/controlpanels';
import { isSameOrigin } from '../../helpers/sameOrigin';
import { usersGroupsDriver } from '../../helpers/usersGroupsBackend';

const json = (body: unknown, status = 200) =>
  data(body ?? null, {
    status,
    headers: {
      'Content-Type': 'application/json',
      // Names and emails: never kept by a cache.
      'Cache-Control': 'private, no-store',
    },
  });

const failure = (error: unknown, fallback: string) =>
  json(
    { message: errorMessage(error, fallback) },
    Number((error as { status?: number })?.status) || 500,
  );

/** The parts of the splat. An id may have a slash, so it's all the rest. */
const parse = (splat: string | undefined) => {
  const [kind = '', ...rest] = (splat ?? '').split('/');
  return { kind, id: rest.join('/') };
};

/** A positive whole number, or `undefined` to use the driver's default. */
const count = (value: string | null) =>
  value && /^[1-9]\d{0,5}$/.test(value) ? Number(value) : undefined;

/** The answer of the driver's method for the path, or `undefined` for an unknown one. */
function read(
  driver: UsersGroupsDriver,
  splat: string | undefined,
  query: URLSearchParams,
): Promise<unknown> | undefined {
  const { kind, id } = parse(splat);
  const search = query.get('search') || undefined;
  const limit = count(query.get('limit'));
  switch (kind) {
    case '@settings':
      return driver.getSettings();
    case '@roles':
      return driver.listRoles();
    case '@user-schema':
      return driver.getUserSchema();
    case '@group-graph':
      return driver.listGroupGraph();
    case '@export-users':
      return driver
        .exportUsersCsv?.()
        .then(async (file) => ({ csv: await file.text() }));
    case 'users':
      return id
        ? driver.getUser(id)
        : driver.searchUsers({ search, groups: query.getAll('group'), limit });
    case 'groups':
      return id
        ? driver.getGroup(id, { membersLimit: count(query.get('members')) })
        : driver.searchGroups({ search, limit });
  }
}

/**
 * The users and groups control panel's data, for the Aurora driver. Each path
 * calls a method of `@plone/controlpanels`' plone.restapi driver on the
 * server, with the user's credentials: Plone decides what they may read. Any
 * other path is refused, so this is not a proxy to the backend.
 *
 * - `GET /@users-groups/users[?search=&group=&limit=]`: `searchUsers`
 * - `GET /@users-groups/users/{id}`: `getUser`
 * - `GET /@users-groups/groups[?search=&limit=]`: `searchGroups`
 * - `GET /@users-groups/groups/{id}[?members=]`: `getGroup`
 * - `GET /@users-groups/@settings`, `@roles`, `@user-schema` and
 *   `@group-graph`
 * - `GET /@users-groups/@export-users`: `exportUsersCsv`, as `{ csv }`
 */
export async function loader({
  params,
  request,
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request, context);
  try {
    const driver = await usersGroupsDriver(context.get(ploneClientContext));
    const answer = read(driver, params['*'], new URL(request.url).searchParams);
    if (!answer) return json({ message: 'Not found' }, 404);
    return json(await answer);
  } catch (error) {
    return failure(error, "The data couldn't be loaded");
  }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isId = (value: unknown): value is string =>
  typeof value === 'string' && value !== '';
const areIds = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(isId);
const areSwitches = (value: unknown): value is Record<string, boolean> =>
  isObject(value) &&
  Object.values(value).every((on) => typeof on === 'boolean');
/** Whether these keys are text, or left out. */
const areTexts = (value: Record<string, unknown>, keys: string[]) =>
  keys.every((key) => ['string', 'undefined'].includes(typeof value[key]));

type Body = Record<string, unknown>;

/**
 * The changes, by path. Each gives the answer of the driver's method, or
 * `undefined` when the body isn't what it takes. The ids are in the body, so
 * they stay out of the logs.
 */
const CHANGES: Record<
  string,
  (driver: UsersGroupsDriver, body: Body) => Promise<unknown> | undefined
> = {
  '@create-user': (driver, { user }) =>
    isObject(user) &&
    typeof user.email === 'string' &&
    areIds(user.roles) &&
    areIds(user.groups)
      ? driver.createUser(user as unknown as NewUser)
      : undefined,
  '@update-user': (driver, { id, changes }) =>
    isId(id) &&
    isObject(changes) &&
    (changes.roles === undefined || areSwitches(changes.roles)) &&
    (changes.properties === undefined || isObject(changes.properties))
      ? driver.updateUser(id, changes as UserChanges)
      : undefined,
  '@change-memberships': (driver, { id, changes }) =>
    isId(id) && areSwitches(changes)
      ? driver.changeMemberships(id, changes as MembershipChanges)
      : undefined,
  '@delete-users': (driver, { ids, options }) =>
    areIds(ids) && (options === undefined || areSwitches(options))
      ? driver.deleteUsers(ids, options)
      : undefined,
  '@reset-password': (driver, { id }) =>
    isId(id) ? driver.resetPassword?.(id) : undefined,
  '@reset-passwords': (driver, { ids }) =>
    areIds(ids) ? driver.resetPasswords?.(ids) : undefined,
  '@set-users-roles': (driver, { ids, roles }) =>
    areIds(ids) && areSwitches(roles)
      ? driver.setUsersRoles(ids, roles)
      : undefined,
  '@import-users': (driver, { csv }) =>
    isId(csv)
      ? driver.importUsersCsv?.(new Blob([csv], { type: 'text/csv' }))
      : undefined,
  '@create-group': (driver, { group }) =>
    isObject(group) &&
    isId(group.id) &&
    typeof group.title === 'string' &&
    areTexts(group, ['description', 'email']) &&
    areIds(group.roles)
      ? driver.createGroup(group as unknown as NewGroup)
      : undefined,
  '@update-group': (driver, { id, changes }) =>
    isId(id) &&
    isObject(changes) &&
    areTexts(changes, ['title', 'description', 'email']) &&
    (changes.roles === undefined || areIds(changes.roles))
      ? driver.updateGroup(id, changes as GroupChanges)
      : undefined,
  '@delete-groups': (driver, { ids }) =>
    areIds(ids) ? driver.deleteGroups(ids) : undefined,
  '@change-members': (driver, { id, changes }) =>
    isId(id) && areSwitches(changes)
      ? driver.changeMembers(id, changes as MembershipChanges)
      : undefined,
};

/**
 * The users and groups control panel's changes: `POST` with a JSON body, to
 * one of the paths of `CHANGES`. Only for this site's own pages: the login is
 * in a cookie, which the browser would also send for another site's.
 */
export async function action({
  params,
  request,
  context,
}: ActionFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request, context);
  if (request.method !== 'POST') {
    return json({ message: 'Method not allowed' }, 405);
  }
  if (!isSameOrigin(request)) {
    return json({ message: 'Not allowed from another site' }, 403);
  }
  const type = request.headers.get('Content-Type')?.split(';')[0].trim();
  if (type !== 'application/json') {
    return json({ message: 'Only JSON is accepted' }, 415);
  }
  const path = params['*'] ?? '';
  if (!Object.hasOwn(CHANGES, path)) {
    return json({ message: 'Not found' }, 404);
  }
  try {
    const body = await request.json().catch(() => undefined);
    const driver = await usersGroupsDriver(context.get(ploneClientContext));
    const answer = isObject(body) ? CHANGES[path](driver, body) : undefined;
    if (!answer) return json({ message: 'Invalid request' }, 400);
    return json(await answer);
  } catch (error) {
    return failure(error, "The change couldn't be made");
  }
}
