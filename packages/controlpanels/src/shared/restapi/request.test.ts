import { describe, expect, it, vi } from 'vitest';
import {
  errorMessage,
  statusOf,
  withQuery,
  wrapRequest,
  type RestApiRequest,
} from './request';

describe('statusOf', () => {
  it('reads the status of a failed request', () => {
    expect(statusOf({ status: 404 })).toBe(404);
    expect(statusOf({ status: '401' })).toBe(401);
  });

  it('is undefined without a usable status', () => {
    expect(statusOf({})).toBeUndefined();
    expect(statusOf({ status: 0 })).toBeUndefined();
    expect(statusOf({ status: 'unknown' })).toBeUndefined();
    expect(statusOf(null)).toBeUndefined();
    expect(statusOf(undefined)).toBeUndefined();
  });
});

describe('errorMessage', () => {
  it('prefers the message the content API sends', () => {
    expect(
      errorMessage({ data: { message: 'Type already exists' } }, 'Failed'),
    ).toBe('Type already exists');
    expect(errorMessage({}, 'Failed')).toBe('Failed');
  });

  it("reads superagent's body and plone.restapi's nested error", () => {
    expect(
      errorMessage(
        { response: { body: { error: { message: 'Not allowed' } } } },
        'Failed',
      ),
    ).toBe('Not allowed');
    expect(
      errorMessage({ data: { error: { message: 'Bad request' } } }, 'Failed'),
    ).toBe('Bad request');
  });

  it("falls back to the error's own message, then to the fallback", () => {
    expect(errorMessage(new Error('Network down'), 'Failed')).toBe(
      'Network down',
    );
    expect(errorMessage(null, 'Failed')).toBe('Failed');
  });

  it('leaves query strings out of the message', () => {
    expect(
      errorMessage(
        new Error('cannot GET /@users?search=ann%40example.com (404)'),
        'Failed',
      ),
    ).toBe('cannot GET /@users (404)');
    expect(
      errorMessage(
        {
          data: {
            message:
              'Resource not found: http://localhost:8080/Plone/++api++/@users/x?search=a&b=c',
          },
        },
        'Failed',
      ),
    ).toBe('Resource not found: http://localhost:8080/Plone/++api++/@users/x');
  });

  it('keeps messages without a query string as they are', () => {
    expect(errorMessage(new Error('Are you sure?'), 'Failed')).toBe(
      'Are you sure?',
    );
    expect(errorMessage(new Error('Not found: /@groups/x'), 'Failed')).toBe(
      'Not found: /@groups/x',
    );
  });

  it('reads nothing but the message', () => {
    expect(
      errorMessage(
        {
          status: 401,
          headers: { Authorization: 'Bearer secret' },
          config: { headers: { Authorization: 'Bearer secret' } },
        },
        'Failed',
      ),
    ).toBe('Failed');
  });
});

describe('wrapRequest', () => {
  it('passes the call through and resolves with the body', async () => {
    const send = vi.fn(async () => ({ id: 'Event' }));
    const request = wrapRequest(send as unknown as RestApiRequest);
    const options = { params: { b_size: '100' } };
    await expect(request('get', '/@types/Event', options)).resolves.toEqual({
      id: 'Event',
    });
    expect(send).toHaveBeenCalledWith('get', '/@types/Event', options);
  });

  it("fails with plone.restapi's message and the status", async () => {
    const request = wrapRequest((async () => {
      throw { status: 400, data: { message: 'Type already exists' } };
    }) as RestApiRequest);
    const error = await request('post', '/@content-types').catch(
      (reason: unknown) => reason,
    );
    expect(error).toBeInstanceOf(Error);
    expect(error).toMatchObject({
      message: 'Type already exists',
      status: 400,
    });
  });

  it('falls back to the status, method and path', async () => {
    const request = wrapRequest((async () => {
      throw { status: 404 };
    }) as RestApiRequest);
    await expect(request('get', '/x')).rejects.toMatchObject({
      message: 'GET /x failed (404)',
      status: 404,
    });
  });

  it('leaves the query string out of the fallback', async () => {
    const request = wrapRequest((async () => {
      throw { status: 502 };
    }) as RestApiRequest);
    await expect(
      request('get', withQuery('/@users', [['query', 'ann@example.com']])),
    ).rejects.toMatchObject({
      message: 'GET /@users failed (502)',
      status: 502,
    });
  });
});

describe('withQuery', () => {
  it('repeats keys', () => {
    expect(
      withQuery('/@users', [
        ['groups-filter:list', 'Editors'],
        ['groups-filter:list', 'Reviewers'],
      ]),
    ).toBe(
      '/@users?groups-filter%3Alist=Editors&groups-filter%3Alist=Reviewers',
    );
  });

  it('encodes keys and values', () => {
    expect(
      withQuery('/@users', [
        ['query', 'ann@example.com'],
        ['name', 'Ann Lee+1'],
      ]),
    ).toBe('/@users?query=ann%40example.com&name=Ann%20Lee%2B1');
  });

  it('skips missing values and keeps the others', () => {
    expect(
      withQuery('/@users', [
        ['query', undefined],
        ['limit', 20],
        ['search', null],
        ['all', false],
      ]),
    ).toBe('/@users?limit=20&all=false');
  });

  it('appends to an existing query string', () => {
    expect(withQuery('/@users?limit=20', [['query', 'ann']])).toBe(
      '/@users?limit=20&query=ann',
    );
  });

  it('keeps the path without entries', () => {
    expect(withQuery('/@users', [])).toBe('/@users');
    expect(withQuery('/@users', [['query', undefined]])).toBe('/@users');
  });
});
