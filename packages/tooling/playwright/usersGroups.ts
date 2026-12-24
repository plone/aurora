import type { Page } from '@playwright/test';

type Options = { apiURL?: string };

const defaultApiURL = () =>
  process.env.API_PATH ||
  `http://${process.env.BACKEND_HOST || '127.0.0.1'}:55001/${process.env.SITE_ID || 'plone'}`;

async function send(
  page: Page,
  method: 'POST' | 'PATCH',
  path: string,
  data: Record<string, unknown>,
  { apiURL = defaultApiURL() }: Options,
) {
  const response = await page.request.fetch(`${apiURL}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      Authorization: `Basic ${Buffer.from('admin:secret').toString('base64')}`,
    },
    data,
  });
  if (!response.ok()) {
    throw new Error(
      `${method} ${path} returned ${response.status()}: ${await response.text()}`,
    );
  }
}

/** Creates a group as the administrator. */
export const createGroup = (
  page: Page,
  group: { groupname: string; title?: string; roles?: string[] },
  options: Options = {},
) => send(page, 'POST', '/@groups', group, options);

/** Adds a user or a group to a group, as the administrator. */
export const addToGroup = (
  page: Page,
  group: string,
  member: string,
  options: Options = {},
) =>
  send(
    page,
    'PATCH',
    `/@groups/${encodeURIComponent(group)}`,
    { users: { [member]: true } },
    options,
  );

/**
 * Creates a user as the administrator, in the given (existing) groups. The
 * password is for test logins.
 */
export async function createUser(
  page: Page,
  {
    groups = [],
    ...user
  }: {
    username: string;
    fullname?: string;
    email?: string;
    password?: string;
    roles?: string[];
    groups?: string[];
  },
  options: Options = {},
) {
  await send(
    page,
    'POST',
    '/@users',
    {
      email: `${user.username}@example.com`,
      password: 'correct horse battery',
      ...user,
    },
    options,
  );
  // `POST @users` ignores groups.
  for (const group of groups) {
    await addToGroup(page, group, user.username, options);
  }
}
