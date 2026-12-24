import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RouterContextProvider } from 'react-router';
import { ploneClientContext } from '@plone/react-router/context';
import { usersGroupsDriver } from '../../helpers/usersGroupsBackend';
import { action, loader } from './usersGroups';

vi.mock('@plone/react-router', () => ({
  requireAuthCookie: vi.fn().mockResolvedValue('token'),
}));
vi.mock('../../helpers/usersGroupsBackend', () => ({
  usersGroupsDriver: vi.fn(),
}));

const driver = {
  getSettings: vi.fn(),
  listRoles: vi.fn(),
  getUserSchema: vi.fn(),
  listGroupGraph: vi.fn(),
  searchUsers: vi.fn(),
  getUser: vi.fn(),
  searchGroups: vi.fn(),
  getGroup: vi.fn(),
  createUser: vi.fn(),
  updateUser: vi.fn(),
  changeMemberships: vi.fn(),
  deleteUsers: vi.fn(),
  resetPassword: vi.fn(),
  resetPasswords: vi.fn(),
  setUsersRoles: vi.fn(),
  exportUsersCsv: vi.fn(),
  importUsersCsv: vi.fn(),
  createGroup: vi.fn(),
  updateGroup: vi.fn(),
  deleteGroups: vi.fn(),
  changeMembers: vi.fn(),
};

async function get(splat: string, query = '') {
  const request = new Request(`http://aurora/@users-groups/${splat}${query}`);
  const context = new RouterContextProvider();
  context.set(ploneClientContext, {} as any);
  return loader({
    request,
    params: { '*': splat },
    context,
    pattern: '/@users-groups/*',
    url: new URL(request.url),
  } as any);
}

async function post(
  splat: string,
  body: unknown,
  { method = 'POST', ...headers }: Record<string, string> = {},
) {
  const request = new Request(`http://aurora/@users-groups/${splat}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'Sec-Fetch-Site': 'same-origin',
      ...headers,
    },
    body: JSON.stringify(body),
  });
  const context = new RouterContextProvider();
  context.set(ploneClientContext, {} as any);
  return action({ request, params: { '*': splat }, context } as any);
}

beforeEach(() => {
  vi.mocked(usersGroupsDriver).mockResolvedValue(driver as any);
  Object.values(driver).forEach((method) => method.mockResolvedValue('answer'));
});

afterEach(() => vi.resetAllMocks());

describe('the @users-groups resource route', () => {
  it('exports the users as a CSV text', async () => {
    driver.exportUsersCsv.mockResolvedValue(new Blob(['id\nann\n']));
    expect((await get('@export-users')).data).toEqual({ csv: 'id\nann\n' });
  });

  it('imports a CSV text', async () => {
    const answer = await post('@import-users', { csv: 'username\nann\n' });
    expect(answer.data).toBe('answer');
    const file = driver.importUsersCsv.mock.calls[0][0] as Blob;
    expect(await file.text()).toBe('username\nann\n');
    expect(await post('@import-users', { csv: 1 })).toMatchObject({
      init: { status: 400 },
    });
  });

  it.each([
    ['@settings', driver.getSettings],
    ['@roles', driver.listRoles],
    ['@user-schema', driver.getUserSchema],
    ['@group-graph', driver.listGroupGraph],
  ])('answers %s', async (path, method) => {
    expect((await get(path)).data).toBe('answer');
    expect(method).toHaveBeenCalledOnce();
  });

  it('searches users and groups with the query string', async () => {
    await get('users', '?search=ann&group=Editors&group=Reviewers&limit=26');
    expect(driver.searchUsers).toHaveBeenCalledWith({
      search: 'ann',
      groups: ['Editors', 'Reviewers'],
      limit: 26,
    });
    await get('groups', '?search=ed');
    expect(driver.searchGroups).toHaveBeenCalledWith({
      search: 'ed',
      limit: undefined,
    });
  });

  it('ignores a limit that is not a number', async () => {
    await get('users', '?limit=-1%26x=1');
    expect(driver.searchUsers).toHaveBeenCalledWith(
      expect.objectContaining({ limit: undefined }),
    );
  });

  it('reads one user or group, whose id may have a slash', async () => {
    await get('users/a/b');
    expect(driver.getUser).toHaveBeenCalledWith('a/b');
    await get('groups/Editors', '?members=50');
    expect(driver.getGroup).toHaveBeenCalledWith('Editors', {
      membersLimit: 50,
    });
  });

  it('is not a proxy: other paths are not found', async () => {
    const response = await get('@registry/plone.email_from_address');
    expect(response.init?.status).toBe(404);
  });

  it('is never cached', async () => {
    const response = await get('users');
    expect(new Headers(response.init?.headers).get('Cache-Control')).toBe(
      'private, no-store',
    );
  });

  it("passes the backend's refusal on", async () => {
    driver.searchUsers.mockRejectedValue(
      Object.assign(new Error('Not allowed'), { status: 403 }),
    );
    const response = await get('users');
    expect(response.init?.status).toBe(403);
    expect(response.data).toEqual({ message: 'Not allowed' });
  });
});

describe('the changes of the @users-groups resource route', () => {
  const user = { email: 'ann@example.com', roles: ['Member'], groups: [] };

  it('calls the method of the path with the body', async () => {
    expect((await post('@create-user', { user })).data).toBe('answer');
    expect(driver.createUser).toHaveBeenCalledWith(user);

    const changes = { roles: { Editor: true } };
    await post('@update-user', { id: 'ann', changes });
    expect(driver.updateUser).toHaveBeenCalledWith('ann', changes);

    await post('@change-memberships', { id: 'ann', changes: { a: false } });
    expect(driver.changeMemberships).toHaveBeenCalledWith('ann', { a: false });

    const options = { deleteLocalRoles: true, deleteMemberAreas: false };
    await post('@delete-users', { ids: ['ann'], options });
    expect(driver.deleteUsers).toHaveBeenCalledWith(['ann'], options);

    await post('@reset-password', { id: 'ann' });
    expect(driver.resetPassword).toHaveBeenCalledWith('ann');

    await post('@reset-passwords', { ids: ['ann', 'bob'] });
    expect(driver.resetPasswords).toHaveBeenCalledWith(['ann', 'bob']);

    const roles = { Editor: false };
    await post('@set-users-roles', { ids: ['ann', 'bob'], roles });
    expect(driver.setUsersRoles).toHaveBeenCalledWith(['ann', 'bob'], roles);

    const group = { id: 'news', title: 'News', roles: ['Editor'] };
    await post('@create-group', { group });
    expect(driver.createGroup).toHaveBeenCalledWith(group);

    const groupChanges = { title: 'Press', roles: [] };
    await post('@update-group', { id: 'news', changes: groupChanges });
    expect(driver.updateGroup).toHaveBeenCalledWith('news', groupChanges);

    await post('@change-members', { id: 'news', changes: { ann: true } });
    expect(driver.changeMembers).toHaveBeenCalledWith('news', { ann: true });

    await post('@delete-groups', { ids: ['news'] });
    expect(driver.deleteGroups).toHaveBeenCalledWith(['news']);
  });

  it.each([
    ['@create-user', { user: { ...user, roles: 'Manager' } }],
    ['@update-user', { id: '', changes: {} }],
    ['@update-user', { id: 'ann', changes: { roles: { Editor: 'yes' } } }],
    ['@change-memberships', { id: 'ann', changes: ['a'] }],
    ['@delete-users', { ids: 'ann' }],
    ['@reset-password', null],
    ['@reset-passwords', { ids: 'ann' }],
    ['@set-users-roles', { ids: ['ann'], roles: ['Editor'] }],
    ['@create-group', { group: { id: '', title: 'News', roles: [] } }],
    ['@update-group', { id: 'news', changes: { roles: { Editor: true } } }],
    ['@update-group', { id: 'news', changes: { email: null } }],
    ['@change-members', { id: 'news', changes: { ann: 1 } }],
    ['@delete-groups', { ids: [''] }],
  ])('refuses a wrong body for %s', async (path, body) => {
    expect((await post(path, body)).init?.status).toBe(400);
    Object.values(driver).forEach((method) =>
      expect(method).not.toHaveBeenCalled(),
    );
  });

  it.each([
    [403, '@reset-password', { 'Sec-Fetch-Site': 'cross-site' }],
    [415, '@reset-password', { 'Content-Type': 'text/plain' }],
    [405, '@reset-password', { method: 'DELETE' }],
    [404, 'users/ann', {}],
    [404, 'toString', {}],
  ])('answers %s for %s with %o', async (status, path, headers) => {
    const response = await post(
      path,
      { id: 'ann' },
      headers as Record<string, string>,
    );
    expect(response.init?.status).toBe(status);
    expect(driver.resetPassword).not.toHaveBeenCalled();
  });

  it("passes the backend's refusal on", async () => {
    driver.updateUser.mockRejectedValue(
      Object.assign(new Error('Not allowed'), { status: 403 }),
    );
    const response = await post('@update-user', { id: 'ann', changes: {} });
    expect(response.init?.status).toBe(403);
    expect(response.data).toEqual({ message: 'Not allowed' });
  });
});
