import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RouterContextProvider } from 'react-router';
import { ploneClientContext } from '@plone/react-router/context';
import { usersGroupsDriver } from '../../helpers/usersGroupsBackend';
import { loader } from './usersGroups';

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

beforeEach(() => {
  vi.mocked(usersGroupsDriver).mockResolvedValue(driver as any);
  Object.values(driver).forEach((method) => method.mockResolvedValue('answer'));
});

afterEach(() => vi.resetAllMocks());

describe('the @users-groups resource route', () => {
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
