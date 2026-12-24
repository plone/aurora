import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RouterContextProvider } from 'react-router';
import type { User } from '@plone/types';
import {
  ploneClientContext,
  ploneUserContext,
} from '@plone/react-router/context';
import { restApiBackend, restApiRequest } from '../helpers/restApiBackend';
import { loader } from './usersGroups';
import { loader as redirectLoader } from './usersGroupsRedirect';

vi.mock('@plone/react-router', () => ({
  requireAuthCookie: vi.fn().mockResolvedValue('token'),
}));
vi.mock('../helpers/restApiBackend', () => ({
  restApiBackend: vi.fn(),
  restApiRequest: vi.fn(),
}));

const user = (extra: Partial<User> = {}) =>
  ({
    id: 'ann',
    roles: ['Member', 'Site Administrator', 'Authenticated'],
    groups: {
      '@id': '',
      items: [
        { id: 'AuthenticatedUsers', title: 'Authenticated Users' },
        { id: 'Site Administrators', title: 'Site Administrators' },
      ],
      items_total: 2,
    },
    ...extra,
  }) as User;

function load(viewer: User | null, params: Record<string, string> = {}) {
  const context = new RouterContextProvider();
  context.set(ploneClientContext, {} as any);
  context.set(ploneUserContext, viewer as any);
  return loader({
    request: new Request('http://aurora/@@controlpanel/users-groups'),
    params,
    context,
  } as any);
}

/** What a loader throws, or an error when it doesn't. */
const thrown = (promise: Promise<unknown>) =>
  promise.then(
    () => {
      throw new Error('The loader did not throw');
    },
    (error) => error,
  );

beforeEach(() => {
  vi.mocked(restApiBackend).mockResolvedValue({
    services: [],
    features: {},
  } as any);
});

afterEach(() => vi.resetAllMocks());

describe('the users and groups control panel route', () => {
  it('gives the panel the viewer, without what everybody has', async () => {
    const { viewer, section } = await load(user(), { section: 'users' });
    expect(section).toBe('users');
    expect(viewer).toEqual({
      id: 'ann',
      roles: ['Member', 'Site Administrator'],
      groups: ['Site Administrators'],
    });
    expect(restApiRequest).not.toHaveBeenCalled();
  });

  it('reads the rest of a long list of groups', async () => {
    const request = vi.fn().mockResolvedValue(
      user({
        groups: {
          '@id': '',
          items: ['a', 'b', 'c'].map((id) => ({ id, title: id })),
          items_total: 3,
        },
      } as Partial<User>),
    );
    vi.mocked(restApiRequest).mockReturnValue(request as any);
    const { viewer } = await load(
      user({
        groups: { '@id': '', items: [{ id: 'a', title: 'a' }], items_total: 3 },
      } as Partial<User>),
      { section: 'users' },
    );
    expect(request).toHaveBeenCalledWith('get', '/@users/ann', {
      params: { b_size: '3' },
    });
    expect(viewer.groups).toEqual(['a', 'b', 'c']);
  });

  it('accepts a user without groups, like the root admin', async () => {
    const { viewer } = await load(
      user({ roles: ['Manager'], groups: undefined }),
      { section: 'users' },
    );
    expect(viewer.groups).toEqual([]);
  });

  it.each([
    ['a plain member', user({ roles: ['Member'] })],
    ['an unknown user', null],
  ])('refuses %s', async (_, viewer) => {
    const error = await thrown(load(viewer, { section: 'users' }));
    expect(error.init.status).toBe(403);
  });

  it.each([undefined, 'memberships', 'nonsense'])(
    'goes to the users from the section %s',
    async (section) => {
      const response = await thrown(load(user(), section ? { section } : {}));
      expect(response.status).toBe(302);
      expect(response.headers.get('Location')).toBe(
        '/@@controlpanel/users-groups/users',
      );
    },
  );
});

describe("the redirects from Volto's control panels", () => {
  it.each([
    ['users', undefined, 'users'],
    ['users/ann', 'ann', 'users/ann'],
    ['groups', undefined, 'groups'],
    [
      'groups/Site%20Administrators',
      'Site Administrators',
      'groups/Site%20Administrators',
    ],
    ['usergroupmembership', undefined, 'memberships'],
  ])('%s', (from, id, to) => {
    const response = redirectLoader({
      request: new Request(`http://aurora/@@controlpanel/${from}`),
      params: { id },
    } as any);
    expect(response.status).toBe(301);
    expect(response.headers.get('Location')).toBe(
      `/@@controlpanel/users-groups/${to}`,
    );
  });
});
