import {
  data,
  RouterContextProvider,
  type LoaderFunctionArgs,
} from 'react-router';
import { ploneClientContext } from '@plone/react-router/context';
import { requireAuthCookie } from '@plone/react-router';
import { errorMessage, type UsersGroupsDriver } from '@plone/controlpanels';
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
 */
export async function loader({
  params,
  request,
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request);
  try {
    const driver = await usersGroupsDriver(context.get(ploneClientContext));
    const answer = read(driver, params['*'], new URL(request.url).searchParams);
    if (!answer) return json({ message: 'Not found' }, 404);
    return json(await answer);
  } catch (error) {
    return json(
      { message: errorMessage(error, "The data couldn't be loaded") },
      Number((error as { status?: number })?.status) || 500,
    );
  }
}
