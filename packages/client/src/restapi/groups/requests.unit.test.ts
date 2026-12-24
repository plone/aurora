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

describe('getGroups request', () => {
  it('works without arguments', async () => {
    await cli.getGroups();
    expect(url().pathname).toBe('/++api++/@groups');
    expect(url().search).toBe('');
  });

  it('sends the query and the limit', async () => {
    await cli.getGroups({ query: 'R&D', limit: 10 });
    expect(Object.fromEntries(url().searchParams)).toEqual({
      query: 'R&D',
      limit: '10',
    });
  });
});

describe('updateGroup request', () => {
  it('sends the roles and the changes to the members', async () => {
    const data = { roles: ['Editor'], users: { ann: true, bob: false } };
    await cli.updateGroup({ id: 'press', data });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual(data);
  });
});
