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

describe('getPrincipals request', () => {
  it('encodes the search', async () => {
    await cli.getPrincipals({ search: 'R&D #1+é' });
    expect(url().pathname).toBe('/++api++/@principals');
    expect(url().hash).toBe('');
    expect(Object.fromEntries(url().searchParams)).toEqual({
      search: 'R&D #1+é',
    });
  });
});
