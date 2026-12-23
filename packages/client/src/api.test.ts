import { describe, vi, beforeEach, afterEach, it, expect } from 'vitest';
import { apiRequest, fetchRequestAdapter, getBackendURL } from './api';

const config = { apiPath: 'http://example.com' };

function jsonResponse(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    status: 200,
    ...init,
    headers: { 'Content-Type': 'application/json', ...init.headers },
  });
}

describe('apiRequest', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('calls fetch once with the backend URL', async () => {
    await apiRequest('GET', '/path', { config });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('http://example.com/++api++/path');
  });

  it('returns the status, headers and the parsed JSON body', async () => {
    const response = await apiRequest('GET', '/path', { config });
    expect(response).toMatchObject({
      status: 200,
      headers: { 'content-type': 'application/json' },
      data: { ok: true },
    });
  });

  it('returns a text body that is not JSON as a string', async () => {
    fetchMock.mockResolvedValue(
      new Response('hello', { headers: { 'Content-Type': 'text/plain' } }),
    );
    const response = await apiRequest('GET', '/path', { config });
    expect(response.data).toBe('hello');
  });

  it('returns an empty string for a response without content', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    const response = await apiRequest('PATCH', '/path', { config });
    expect(response).toMatchObject({ status: 204, data: '' });
  });

  it('returns a binary body as a Blob', async () => {
    fetchMock.mockResolvedValue(
      new Response(new Uint8Array([1, 2, 3]), {
        headers: { 'Content-Type': 'image/png' },
      }),
    );
    const response = await apiRequest('GET', '/image', { config });
    expect(response.data).toBeInstanceOf(Blob);
    expect((response.data as Blob).size).toBe(3);
  });

  describe('errors', () => {
    it('rejects with the status and the body of 4xx responses', async () => {
      fetchMock.mockResolvedValue(
        jsonResponse({ message: 'Not found' }, { status: 404 }),
      );

      await expect(apiRequest('GET', '/path', { config })).rejects.toEqual({
        status: 404,
        data: { message: 'Not found' },
        location: undefined,
      });
    });

    it('rejects with the status and the body of 5xx responses', async () => {
      fetchMock.mockResolvedValue(
        jsonResponse({ type: 'Error', message: 'boom' }, { status: 500 }),
      );

      await expect(apiRequest('GET', '/path', { config })).rejects.toEqual({
        status: 500,
        data: { type: 'Error', message: 'boom' },
        location: undefined,
      });
    });

    it('includes the location in the error for 3xx responses', async () => {
      fetchMock.mockResolvedValue(
        new Response(null, {
          status: 301,
          headers: { Location: 'http://example.com/++api++/new-path?foo=bar' },
        }),
      );

      await expect(
        apiRequest('GET', '/path', { config, maxRedirects: 0 }),
      ).rejects.toEqual({
        status: 301,
        data: '',
        location: '/new-path',
      });
      expect(fetchMock.mock.calls[0][1].redirect).toBe('manual');
    });

    it('strips a custom apiSuffix from the location', async () => {
      fetchMock.mockResolvedValue(
        new Response(null, {
          status: 302,
          headers: { Location: 'http://example.com/custom-api/another-path' },
        }),
      );

      await expect(
        apiRequest('GET', '/path', {
          config: { ...config, apiSuffix: '/custom-api' },
          maxRedirects: 0,
        }),
      ).rejects.toMatchObject({ status: 302, location: '/another-path' });
    });

    it('follows the redirect when the browser hides it', async () => {
      const opaque = {
        type: 'opaqueredirect',
        status: 0,
      } as unknown as Response;
      fetchMock
        .mockResolvedValueOnce(opaque)
        .mockResolvedValueOnce(jsonResponse({ followed: true }));

      const response = await apiRequest('GET', '/path', {
        config,
        maxRedirects: 0,
      });

      expect(response.data).toEqual({ followed: true });
      expect(fetchMock.mock.calls[1][1].redirect).toBe('follow');
    });

    it('rejects with an error code when the request fails', async () => {
      fetchMock.mockRejectedValue(
        Object.assign(new TypeError('fetch failed'), {
          cause: { code: 'ECONNREFUSED' },
        }),
      );

      await expect(apiRequest('GET', '/path', { config })).rejects.toEqual({
        status: 'ECONNREFUSED',
        data: undefined,
        location: undefined,
      });
    });
  });
});

describe('fetchRequestAdapter', () => {
  it('builds the URL and the fetch options', () => {
    const { url, init } = fetchRequestAdapter('post', '/path', {
      config: { apiPath: 'apiPath', token: 'token123' },
      params: { param1: 'value1' },
      data: { data1: 'value2' },
      headers: { header1: 'value3' },
      checkUrl: false,
    });

    expect(url).toBe(
      `${getBackendURL('apiPath', undefined, '/path')}?param1=value1`,
    );
    expect(init.method).toBe('POST');
    expect(init.redirect).toBe('follow');
    expect(init.body).toBe(JSON.stringify({ data1: 'value2' }));
    const headers = init.headers as Headers;
    expect(headers.get('Accept')).toBe('application/json');
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(headers.get('header1')).toBe('value3');
    expect(headers.get('Authorization')).toBe('Bearer token123');
  });

  it('does not include the Authorization header without a token', () => {
    const { init } = fetchRequestAdapter('GET', '/path', {
      config: { apiPath: 'apiPath' },
    });

    expect((init.headers as Headers).has('Authorization')).toBe(false);
  });

  it('serializes array params in the colon-list format of Zope', () => {
    const { url } = fetchRequestAdapter('GET', '/@search', {
      config: { apiPath: 'http://example.com' },
      params: { portal_type: ['Document', 'News Item'], b_size: 10 },
    });

    expect(url).toBe(
      'http://example.com/++api++/@search?b_size=10&portal_type:list=Document&portal_type:list=News%20Item',
    );
  });

  it('appends the params to a URL that has a query string', () => {
    const { url } = fetchRequestAdapter('GET', 'http://example.com/x?a=1', {
      config: { apiPath: 'http://example.com' },
      params: { b: 2 },
    });

    expect(url).toBe('http://example.com/x?a=1&b=2');
  });

  it('sends FormData as it is, letting fetch set the boundary', () => {
    const data = new FormData();
    data.append('file', new Blob(['x']), 'x.txt');
    const { init } = fetchRequestAdapter('POST', '/path', {
      config: { apiPath: 'apiPath' },
      data,
      headers: { 'Content-Type': 'multipart/form-data' },
    });

    expect(init.body).toBe(data);
    expect((init.headers as Headers).has('Content-Type')).toBe(false);
  });

  it('keeps a Content-Type set by the caller', () => {
    const { init } = fetchRequestAdapter('POST', '/path', {
      config: { apiPath: 'apiPath' },
      data: { a: 1 },
      headers: { 'Content-Type': 'application/json-patch+json' },
    });

    expect((init.headers as Headers).get('Content-Type')).toBe(
      'application/json-patch+json',
    );
  });

  it('does not send a body with GET requests', () => {
    const { init } = fetchRequestAdapter('GET', '/path', {
      config: { apiPath: 'apiPath' },
      data: { a: 1 },
    });

    expect(init.body).toBeUndefined();
  });

  it('skips headers without a value', () => {
    const { init } = fetchRequestAdapter('PATCH', '/path', {
      config: { apiPath: 'apiPath' },
      headers: { 'Lock-Token': undefined },
    });

    expect((init.headers as Headers).has('Lock-Token')).toBe(false);
  });
});
