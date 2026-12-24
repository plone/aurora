import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PloneClient from '../../client';

const cli = PloneClient.initialize({ apiPath: 'http://example.com' });

let fetchMock: ReturnType<typeof vi.fn>;
const url = () => new URL(fetchMock.mock.calls[0][0]);

beforeEach(() => {
  fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('getUser request', () => {
  it('sends `b_size` only when asked to', async () => {
    await cli.getUser({ id: 'ann' });
    expect(url().search).toBe('');

    fetchMock.mockClear();
    await cli.getUser({ id: 'ann', b_size: 100 });
    expect(url().search).toBe('?b_size=100');
  });
});

describe('deleteUser request', () => {
  it('leaves the options to Plone unless they are given', async () => {
    await cli.deleteUser({ id: 'ann' });
    expect(url().pathname).toBe('/++api++/@users/ann');
    expect(url().search).toBe('');
  });

  it('sends the options as numbers, also when they are off', async () => {
    await cli.deleteUser({
      id: 'ann',
      delete_localroles: false,
      delete_memberareas: true,
    });
    expect(Object.fromEntries(url().searchParams)).toEqual({
      delete_localroles: '0',
      delete_memberareas: '1',
    });
  });
});
