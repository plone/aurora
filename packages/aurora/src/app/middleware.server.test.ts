import { expect, describe, it, vi, afterEach, beforeEach } from 'vitest';
import config from '@plone/registry';
import { RouterContextProvider } from 'react-router';
import { jwtDecode } from 'jwt-decode';
import { getAuthFromRequest } from '@plone/react-router';
import {
  contentResourceMiddleware,
  fetchPloneContent,
  getAPIResourceWithAuth,
  getContentExpand,
  getContentExpandParams,
  isResourcePattern,
  installServerMiddleware,
  linkMiddleware,
  matchContentResource,
  multilingualRootRedirect,
  ploneAuthRefusedContext,
  PloneClientMiddleware,
  otherResources,
  unauthorizedLoginRedirect,
  ploneClientContext,
  ploneContentContext,
  ploneSiteContext,
  ploneUserContext,
  routeSkipsContent,
  restoreEditAction,
} from './middleware.server';
import { defaultApiExpanders } from './config/server.server';

vi.mock('jwt-decode');
vi.mock('@plone/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@plone/react-router')>();
  return {
    ...actual,
    getAuthFromRequest: vi.fn(),
  };
});

/** A newer token, which the browser may have got since, stays. */
const expectNoCookies = (response: Response) =>
  expect(response.headers.get('Set-Cookie')).toBeNull();

describe('middleware', () => {
  const initializePloneClientContext = async (
    request: Request,
    context: RouterContextProvider,
  ) => {
    await PloneClientMiddleware(
      {
        request,
        context,
        params: {},
        pattern: '/',
        url: new URL(request.url),
      },
      vi.fn(),
    );
  };

  const registerPloneClientFactory = (ploneClient: Record<string, unknown>) => {
    config.registerUtility({
      name: 'ploneClient',
      type: 'client',
      method: () =>
        ({
          prototype: {},
          initialize: vi.fn().mockReturnValue(ploneClient),
        }) as any,
    });
  };

  afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
  });

  describe('installServerMiddleware', () => {
    it('installs the basic config correctly', async () => {
      const request = new Request('http://example.com');
      const context = new RouterContextProvider();
      const nextMock = vi.fn();

      await installServerMiddleware(
        {
          request,
          context,
          params: {},
          pattern: '/',
          url: new URL(request.url),
        },
        nextMock,
      );

      expect(config.settings).toStrictEqual(
        expect.objectContaining({
          supportedLanguages: ['en'],
          defaultLanguage: 'en',
          apiPath: 'http://localhost:8080/Plone',
        }),
      );
      expect(
        config
          .getUtility({
            name: 'ploneClient',
            type: 'client',
          })
          .method(),
      ).toHaveProperty('initialize');
    });

    it('applies the configuration only once per process', async () => {
      const request = new Request('http://example.com');
      const runMiddleware = () =>
        installServerMiddleware(
          {
            request,
            context: new RouterContextProvider(),
            params: {},
            pattern: '/',
            url: new URL(request.url),
          },
          vi.fn(),
        );
      const countSlotComponents = () =>
        Object.values(config.slots).reduce(
          (total, slot) =>
            total +
            Object.values(slot.data).reduce(
              (sum, components) => sum + components.length,
              0,
            ),
          0,
        );

      await runMiddleware();
      const routes = config.routes?.length;
      const slotComponents = countSlotComponents();

      await runMiddleware();
      await runMiddleware();

      expect(config.routes?.length).toBe(routes);
      expect(countSlotComponents()).toBe(slotComponents);
    });
  });

  describe('PloneClientMiddleware', () => {
    it('initializes the PloneClient and sets it in context', async () => {
      const request = new Request('http://example.com');
      const context = new RouterContextProvider();
      const nextMock = vi.fn();

      vi.mocked(getAuthFromRequest).mockResolvedValue(undefined);
      config.settings.apiPath = 'http://localhost:8080/Plone';
      config.registerUtility({
        name: 'ploneClient',
        type: 'client',
        method: () =>
          ({
            prototype: {},
            initialize: vi.fn().mockReturnValue({
              config: { apiPath: 'http://localhost:8080/Plone' },
            }),
          }) as any,
      });

      await PloneClientMiddleware(
        {
          request,
          context,
          params: {},
          pattern: '/',
          url: new URL(request.url),
        },
        nextMock,
      );

      expect(context.get(ploneClientContext)).toBeDefined();
    });

    it('initializes PloneClient with token when available', async () => {
      const request = new Request('http://example.com');
      const context = new RouterContextProvider();
      const nextMock = vi.fn();

      vi.mocked(getAuthFromRequest).mockResolvedValue('valid.jwt.token');
      config.settings.apiPath = 'http://localhost:8080/Plone';
      const initializeMock = vi.fn().mockReturnValue({});
      config.registerUtility({
        name: 'ploneClient',
        type: 'client',
        method: () =>
          ({
            prototype: {},
            initialize: initializeMock,
          }) as any,
      });

      await PloneClientMiddleware(
        {
          request,
          context,
          params: {},
          pattern: '/',
          url: new URL(request.url),
        },
        nextMock,
      );

      expect(initializeMock).toHaveBeenCalledWith({
        apiPath: 'http://localhost:8080/Plone',
        token: 'valid.jwt.token',
      });
    });
  });

  describe('otherResources', () => {
    it('ignore regular internal content requests', async () => {
      const request = new Request('http://example.com');
      const context = new RouterContextProvider();
      const params = { '*': '' };
      const nextMock = vi.fn();

      await otherResources(
        {
          request,
          params,
          context,
          pattern: '/',
          url: new URL(request.url),
        },
        nextMock,
      );
    });

    it('blocks requests to special urls: css', async () => {
      const request = new Request('http://example.com');
      const context = new RouterContextProvider();
      const params = { '*': 'style.css' };
      const nextMock = vi.fn();

      try {
        await otherResources(
          {
            request,
            params,
            context,
            pattern: '/style.css',
            url: new URL(request.url),
          },
          nextMock,
        );
      } catch (err: any) {
        expect(err.init.status).toEqual(404);
      }
    });

    it('blocks requests to special urls: css.map', async () => {
      const request = new Request('http://example.com');
      const context = new RouterContextProvider();
      const params = { '*': 'style.css.map' };
      const nextMock = vi.fn();

      try {
        await otherResources(
          {
            request,
            params,
            context,
            pattern: '/style.css.map',
            url: new URL(request.url),
          },
          nextMock,
        );
      } catch (err: any) {
        expect(err.init.status).toEqual(404);
      }
    });

    // it('blocks requests to special urls: favicon.ico', async () => {
    //   const request = new Request('http://example.com');
    //   const context = new RouterContextProvider();
    //   const params = { '*': 'favicon.ico' };
    //   const nextMock = vi.fn();

    //   try {
    //     await otherResources({ request, params, context }, nextMock);
    //   } catch (err: any) {
    //     expect(err.init.status).toEqual(404);
    //   }

    //   // This is needed in v7.4.0 even if it should not be mandatory
    //   // Relevant issue: https://github.com/remix-run/react-router/issues/13274
    //   expect(nextMock).not.toHaveBeenCalled();
    // });

    // it('blocks requests to special urls: full https links', async () => {
    //   const request = new Request('http://example.com');
    //   const context = new RouterContextProvider();
    //   const params = { '*': 'https://another.site' };
    //   const nextMock = vi.fn();

    //   try {
    //     await otherResources({ request, params, context }, nextMock);
    //   } catch (err: any) {
    //     expect(err.init.status).toEqual(404);
    //   }

    //   // This is needed in v7.4.0 even if it should not be mandatory
    //   // Relevant issue: https://github.com/remix-run/react-router/issues/13274
    //   expect(nextMock).not.toHaveBeenCalled();
    // });

    it('blocks requests to special urls: expand', async () => {
      const request = new Request('http://example.com');
      const context = new RouterContextProvider();
      const params = { '*': '?expand=breadcrumbs' };
      const nextMock = vi.fn();

      try {
        await otherResources(
          {
            request,
            params,
            context,
            pattern: '/?expand=breadcrumbs',
            url: new URL(request.url),
          },
          nextMock,
        );
      } catch (err: any) {
        expect(err.init.status).toEqual(404);
      }
    });

    it('blocks requests to special urls: assets', async () => {
      const request = new Request('http://example.com');
      const context = new RouterContextProvider();
      const params = { '*': 'assets/image.png' };
      const nextMock = vi.fn();

      try {
        await otherResources(
          {
            request,
            params,
            context,
            pattern: '/assets/image.png',
            url: new URL(request.url),
          },
          nextMock,
        );
      } catch (err: any) {
        expect(err.init.status).toEqual(404);
      }
    });

    it('blocks requests to .well-known paths', async () => {
      const request = new Request('http://example.com');
      const context = new RouterContextProvider();
      const params = {
        '*': '.well-known/appspecific/com.chrome.devtools.json',
      };
      const nextMock = vi.fn();

      try {
        await otherResources(
          {
            request,
            params,
            context,
            pattern: '/.well-known/appspecific/com.chrome.devtools.json',
            url: new URL(request.url),
          },
          nextMock,
        );
      } catch (err: any) {
        expect(err).toBeInstanceOf(Response);
        expect(err.status).toEqual(200);
      }
    });
  });

  describe('getAPIResourceWithAuth', () => {
    it('ignore regular internal content requests', async () => {
      const request = new Request('http://example.com');
      const context = new RouterContextProvider();
      const params = { '*': '' };
      const nextMock = vi.fn();

      await getAPIResourceWithAuth(
        {
          request,
          params,
          context,
          pattern: '/',
          url: new URL(request.url),
        },
        nextMock,
      );
    });

    it('intercepts requests to special urls: @@images', async () => {
      const request = new Request('http://example.com');
      const context = new RouterContextProvider();
      const params = { '*': 'image.png/@@images/image' };
      const nextMock = vi.fn();
      const fetchMock = vi.fn().mockResolvedValue({
        status: 200,
        body: 'image',
      });
      global.fetch = fetchMock;

      await getAPIResourceWithAuth(
        {
          request,
          params,
          context,
          pattern: '/image.png/@@images/image',
          url: new URL(request.url),
        },
        nextMock,
      );

      expect(fetchMock).toHaveBeenCalledWith(
        'http://localhost:8080/Plone/image.png/@@images/image',
        expect.objectContaining({
          method: 'GET',
          headers: expect.any(Headers),
        }),
      );
      expect(
        (fetchMock.mock.calls[0]?.[1] as { headers: Headers }).headers.get(
          'Authorization',
        ),
      ).toBeNull();
    });

    it('intercepts requests to special urls: @@download', async () => {
      const request = new Request('http://example.com');
      const context = new RouterContextProvider();
      const params = { '*': 'file.txt/@@download/file' };
      const nextMock = vi.fn();
      const fetchMock = vi.fn().mockResolvedValue({
        status: 200,
        body: 'file',
      });
      global.fetch = fetchMock;

      await getAPIResourceWithAuth(
        {
          request,
          params,
          context,
          pattern: '/file.txt/@@download/file',
          url: new URL(request.url),
        },
        nextMock,
      );

      expect(fetchMock).toHaveBeenCalledWith(
        'http://localhost:8080/Plone/file.txt/@@download/file',
        expect.objectContaining({
          method: 'GET',
          headers: expect.any(Headers),
        }),
      );
      expect(
        (fetchMock.mock.calls[0]?.[1] as { headers: Headers }).headers.get(
          'Authorization',
        ),
      ).toBeNull();
    });

    it('intercepts requests to special urls: @@site-logo', async () => {
      const request = new Request('http://example.com');
      const context = new RouterContextProvider();
      const params = { '*': '@@site-logo/image' };
      const nextMock = vi.fn();
      const fetchMock = vi.fn().mockResolvedValue({
        status: 200,
        body: 'logo',
      });
      global.fetch = fetchMock;

      await getAPIResourceWithAuth(
        {
          request,
          params,
          context,
          pattern: '/@@site-logo/image',
          url: new URL(request.url),
        },
        nextMock,
      );

      expect(fetchMock).toHaveBeenCalledWith(
        'http://localhost:8080/Plone/@@site-logo/image',
        expect.objectContaining({
          method: 'GET',
          headers: expect.any(Headers),
        }),
      );
      expect(
        (fetchMock.mock.calls[0]?.[1] as { headers: Headers }).headers.get(
          'Authorization',
        ),
      ).toBeNull();
    });

    it('intercepts requests to special urls: @portrait', async () => {
      const request = new Request('http://example.com', {
        headers: { Accept: 'image/avif,image/webp,image/*,*/*;q=0.8' },
      });
      const context = new RouterContextProvider();
      const params = { '*': '@portrait/username' };
      const nextMock = vi.fn();
      const fetchMock = vi.fn().mockResolvedValue({
        status: 200,
        body: 'portrait',
      });
      global.fetch = fetchMock;

      await getAPIResourceWithAuth(
        {
          request,
          params,
          context,
          pattern: '/@portrait/username',
          url: new URL(request.url),
        },
        nextMock,
      );

      expect(fetchMock).toHaveBeenCalledWith(
        'http://localhost:8080/Plone/@portrait/username',
        expect.objectContaining({
          method: 'GET',
          headers: expect.any(Headers),
        }),
      );
      expect(
        (fetchMock.mock.calls[0]?.[1] as { headers: Headers }).headers.get(
          'Authorization',
        ),
      ).toBeNull();
      expect(
        (fetchMock.mock.calls[0]?.[1] as { headers: Headers }).headers.get(
          'Accept',
        ),
      ).toBe('application/json');
    });

    it('retries resource requests anonymously after a 401 and leaves the cookies alone', async () => {
      const request = new Request('http://example.com', {
        headers: {
          Cookie: 'aurora_auth=token',
        },
      });
      const context = new RouterContextProvider();
      const params = { '*': 'image.png/@@images/image' };
      const nextMock = vi.fn();
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response('unauthorized', {
            status: 401,
            statusText: 'Unauthorized',
          }),
        )
        .mockResolvedValueOnce(
          new Response('image', {
            status: 200,
            headers: { 'Content-Type': 'image/png' },
          }),
        );
      global.fetch = fetchMock;
      vi.mocked(getAuthFromRequest).mockResolvedValue('expired.jwt.token');

      const response = (await getAPIResourceWithAuth(
        {
          request,
          params,
          context,
          pattern: '/image.png/@@images/image',
          url: new URL(request.url),
        },
        nextMock,
      )) as Response;

      expect(fetchMock).toHaveBeenNthCalledWith(
        1,
        'http://localhost:8080/Plone/image.png/@@images/image',
        expect.objectContaining({
          headers: expect.any(Headers),
        }),
      );
      expect(fetchMock).toHaveBeenNthCalledWith(
        2,
        'http://localhost:8080/Plone/image.png/@@images/image',
        expect.objectContaining({
          headers: expect.any(Headers),
        }),
      );
      expect(
        (fetchMock.mock.calls[0]?.[1] as { headers: Headers }).headers.get(
          'Authorization',
        ),
      ).toBe('Bearer expired.jwt.token');
      expect(
        (fetchMock.mock.calls[1]?.[1] as { headers: Headers }).headers.get(
          'Authorization',
        ),
      ).toBeNull();
      expect(response.status).toBe(200);
      expectNoCookies(response);
    });

    it('keeps the session of a user without permission for a resource', async () => {
      const request = new Request('http://example.com');
      global.fetch = vi.fn(async () => new Response('no', { status: 401 }));
      vi.mocked(getAuthFromRequest).mockResolvedValue('valid.jwt.token');

      const response = (await getAPIResourceWithAuth(
        {
          request,
          params: { '*': 'image.png/@@images/image' },
          context: new RouterContextProvider(),
          pattern: '/image.png/@@images/image',
          url: new URL(request.url),
        },
        vi.fn(),
      )) as Response;

      expect(response.status).toBe(401);
      expect(response.headers.get('Set-Cookie')).toBeNull();
    });

    const getResource = (path: string, headers?: HeadersInit) => {
      const request = new Request(`http://example.com/${path}`, { headers });
      return getAPIResourceWithAuth(
        {
          request,
          params: { '*': path },
          context: new RouterContextProvider(),
          pattern: '/*',
          url: new URL(request.url),
        },
        vi.fn(),
      );
    };

    it.each([
      'file.pdf/@@download/file',
      'file.pdf/@@display-file/file',
      'file.pdf/@@display-file',
      'news/party/ics_view',
      'ics_view',
    ])('passes %s on with the headers of the backend', async (path) => {
      const backendResponse = new Response('file', {
        status: 206,
        headers: {
          'Content-Type': 'image/svg+xml',
          'Content-Disposition': "attachment; filename*=UTF-8''a.svg",
          'Content-Security-Policy': "script-src 'none'",
          'Content-Range': 'bytes 0-3/10',
        },
      });
      const fetchMock = vi.fn(
        async (_url: string, _init: { headers: Headers }) => backendResponse,
      );
      global.fetch = fetchMock as any;
      vi.mocked(getAuthFromRequest).mockResolvedValue('valid.jwt.token');

      const response = await getResource(path, { Range: 'bytes=0-3' });

      expect(response).toBe(backendResponse);
      const [url, { headers }] = fetchMock.mock.calls[0];
      expect(url).toBe(`http://localhost:8080/Plone/${path}`);
      expect(headers.get('Authorization')).toBe('Bearer valid.jwt.token');
      expect(headers.get('Range')).toBe('bytes=0-3');
      expect(headers.get('Accept')).toBe('application/json');
      expect(headers.get('Accept-Encoding')).toBe('identity');
    });

    it.each(['my-ics_view', 'ics_view/page', 'my-@@display-file/page'])(
      'ignores the page %s',
      async (path) => {
        const fetchMock = vi.fn();
        global.fetch = fetchMock;

        expect(await getResource(path)).toBeUndefined();
        expect(fetchMock).not.toHaveBeenCalled();
      },
    );

    it('leaves a file that the user may not see to the content middleware', async () => {
      global.fetch = vi.fn(async () => new Response('no', { status: 401 }));
      vi.mocked(getAuthFromRequest).mockResolvedValue('valid.jwt.token');

      expect(await getResource('party/ics_view')).toBeUndefined();
    });

    it('shows the not found page for a missing file', async () => {
      global.fetch = vi.fn(async () => new Response('{}', { status: 404 }));
      vi.mocked(getAuthFromRequest).mockResolvedValue(undefined);

      await expect(getResource('nope/ics_view')).rejects.toMatchObject({
        init: { status: 404 },
      });
    });
  });

  describe('getContentExpand', () => {
    beforeEach(() => {
      config.settings.apiExpanders = [...defaultApiExpanders];
    });

    afterEach(() => {
      config.settings.apiExpanders = [];
    });

    it('returns the core expansions', () => {
      expect(getContentExpand('/', false)).toEqual([
        'navroot',
        'breadcrumbs',
        'navigation',
        'actions',
        'translations',
      ]);
      expect(getContentExpand('/', true)).toEqual([
        'navroot',
        'breadcrumbs',
        'navigation',
        'actions',
        'translations',
        'types',
      ]);
    });

    it('adds the expansions of add-ons, once each', () => {
      config.settings.apiExpanders = [
        ...config.settings.apiExpanders,
        { match: '', expand: ['translations', 'navigation'] },
        { match: '/', expand: ['translations', 'workflow'] },
      ];

      expect(getContentExpand('/news', false)).toEqual([
        'navroot',
        'breadcrumbs',
        'navigation',
        'actions',
        'translations',
        'workflow',
      ]);
    });

    it('matches expanders by path prefix', () => {
      config.settings.apiExpanders = [
        { match: '/news', expand: ['news-extra'] },
      ];

      expect(getContentExpand('/news', false)).toContain('news-extra');
      expect(getContentExpand('/news/item', false)).toContain('news-extra');
      expect(getContentExpand('/newsletter', false)).not.toContain(
        'news-extra',
      );
      expect(getContentExpand('/', false)).not.toContain('news-extra');
    });

    it('ignores Volto-shaped expanders', () => {
      config.settings.apiExpanders = [
        { match: '', GET_CONTENT: ['translations'] },
      ];

      expect(getContentExpand('/', false)).not.toContain('translations');
    });

    it('lets add-ons change the core expansions', () => {
      config.settings.apiExpanders = [
        { match: '', expand: ['navroot', 'breadcrumbs', 'actions'] },
      ];

      expect(getContentExpand('/', false)).toEqual([
        'navroot',
        'breadcrumbs',
        'actions',
      ]);
    });

    it('applies authenticated expanders to signed-in users only', () => {
      config.settings.apiExpanders = [
        { match: '', expand: ['my-profile'], authenticated: true },
      ];

      expect(getContentExpand('/', true)).toContain('my-profile');
      expect(getContentExpand('/', false)).not.toContain('my-profile');
    });
  });

  describe('getContentExpandParams', () => {
    afterEach(() => {
      config.settings.apiExpanders = [];
    });

    it('returns nothing when no expander sets parameters', () => {
      config.settings.apiExpanders = [
        ...defaultApiExpanders,
        { match: '', expand: ['inherit'], params: {} },
      ];

      expect(getContentExpandParams('/', false)).toBeUndefined();
      expect(getContentExpandParams('/', true)).toBeUndefined();
    });

    it('merges lists without duplicates', () => {
      config.settings.apiExpanders = [
        {
          match: '',
          expand: ['inherit'],
          params: { 'expand.inherit.behaviors': ['my.header', 'my.theme'] },
        },
        {
          match: '',
          expand: ['inherit'],
          params: { 'expand.inherit.behaviors': ['my.theme', 'my.footer'] },
        },
      ];

      expect(getContentExpandParams('/', false)).toEqual({
        'expand.inherit.behaviors': ['my.header', 'my.theme', 'my.footer'],
      });
      // The configuration stays as it was.
      expect(config.settings.apiExpanders[0]).toHaveProperty('params', {
        'expand.inherit.behaviors': ['my.header', 'my.theme'],
      });
    });

    it('takes the last single value', () => {
      config.settings.apiExpanders = [
        {
          match: '',
          expand: ['navigation'],
          params: { 'expand.navigation.depth': 3 },
        },
        {
          match: '',
          expand: ['navigation'],
          params: { 'expand.navigation.depth': 2 },
        },
      ];

      expect(getContentExpandParams('/', false)).toEqual({
        'expand.navigation.depth': 2,
      });
    });

    it('applies `match`, `authenticated` and ignores Volto-shaped expanders', () => {
      config.settings.apiExpanders = [
        {
          match: '/news',
          expand: ['navigation'],
          params: { 'expand.navigation.depth': 3 },
        },
        {
          match: '',
          expand: ['my-profile'],
          params: { 'expand.my-profile.full': true },
          authenticated: true,
        },
        {
          match: '',
          GET_CONTENT: ['inherit'],
          querystring: { 'expand.inherit.behaviors': 'my.header' },
        },
      ];

      expect(getContentExpandParams('/news/item', false)).toEqual({
        'expand.navigation.depth': 3,
      });
      expect(getContentExpandParams('/newsletter', false)).toBeUndefined();
      expect(getContentExpandParams('/newsletter', true)).toEqual({
        'expand.my-profile.full': true,
      });
    });
  });

  describe('fetchPloneContent', () => {
    beforeEach(() => {
      config.settings.apiExpanders = [...defaultApiExpanders];
    });

    afterEach(() => {
      delete config.utilities['ploneClient'];
      config.settings.apiExpanders = [];
    });

    it('skips fetching for resource routes', async () => {
      const getContentMock = vi.fn();
      const getSiteMock = vi.fn();
      const getUserMock = vi.fn();
      config.settings.apiPath = 'http://example.com';
      registerPloneClientFactory({
        getContent: getContentMock,
        getSite: getSiteMock,
        getUser: getUserMock,
      });
      vi.mocked(getAuthFromRequest).mockResolvedValue('valid.jwt.token');
      vi.mocked(jwtDecode).mockReturnValue({ sub: 'admin' });
      const request = new Request(
        'http://example.com/@objectBrowserWidget/missing',
      );
      const context = new RouterContextProvider();

      await initializePloneClientContext(request, context);

      const result = await fetchPloneContent(
        {
          request,
          params: { '*': 'missing' },
          context,
          pattern: '@objectBrowserWidget/*',
          url: new URL(request.url),
        },
        vi.fn(),
      );

      expect(result).toBeUndefined();
      expect(getContentMock).not.toHaveBeenCalled();
      expect(getSiteMock).not.toHaveBeenCalled();
      expect(getUserMock).not.toHaveBeenCalled();
      expect(() => context.get(ploneContentContext)).toThrow();
    });

    it('fetches content and site and sets them in context', async () => {
      const mockContent = {
        data: { '@id': 'http://example.com/', title: 'Home' },
      };
      const mockSite = { data: { '@id': 'http://example.com/' } };
      const getContentMock = vi.fn().mockResolvedValue(mockContent);
      const getSiteMock = vi.fn().mockResolvedValue(mockSite);
      config.settings.apiPath = 'http://example.com';
      registerPloneClientFactory({
        getContent: getContentMock,
        getSite: getSiteMock,
      });
      const request = new Request('http://example.com');
      const context = new RouterContextProvider();
      const nextMock = vi.fn();

      await initializePloneClientContext(request, context);

      await fetchPloneContent(
        {
          request,
          params: {},
          context,
          pattern: '/',
          url: new URL(request.url),
        },
        nextMock,
      );

      expect(getContentMock).toHaveBeenCalledWith({
        path: '/',
        expand: [
          'navroot',
          'breadcrumbs',
          'navigation',
          'actions',
          'translations',
        ],
      });
      expect(getSiteMock).toHaveBeenCalled();
      expect(context.get(ploneContentContext)).toEqual({
        '@id': '/',
        title: 'Home',
      });
      expect(context.get(ploneSiteContext)).toEqual({ '@id': '/' });
      expect(context.get(ploneClientContext)).toBeDefined();
    });

    it('fetches content for a specific path', async () => {
      const getContentMock = vi.fn().mockResolvedValue({ data: {} });
      const getSiteMock = vi.fn().mockResolvedValue({ data: {} });
      config.settings.apiPath = 'http://example.com';
      registerPloneClientFactory({
        getContent: getContentMock,
        getSite: getSiteMock,
      });
      const request = new Request('http://example.com/test-content');
      const context = new RouterContextProvider();
      const nextMock = vi.fn();

      await initializePloneClientContext(request, context);

      await fetchPloneContent(
        {
          request,
          params: { '*': 'test-content' },
          context,
          pattern: '/test-content',
          url: new URL(request.url),
        },
        nextMock,
      );

      expect(getContentMock).toHaveBeenCalledWith({
        path: '/test-content',
        expand: [
          'navroot',
          'breadcrumbs',
          'navigation',
          'actions',
          'translations',
        ],
      });
    });

    it.each([
      ['*', 'http://example.com/test-content?version=2', '2'],
      // The views show and edit the current content.
      ['/@@edit/*', 'http://example.com/@@edit/test-content?version=2', null],
      // Only a number: it ends up in the path of the API request.
      ['*', 'http://example.com/test-content?version=../../other', null],
    ])(
      'fetches the version of a public page only: %s, %s',
      async (pattern, url, version) => {
        const getContentMock = vi.fn().mockResolvedValue({ data: {} });
        config.settings.apiPath = 'http://example.com';
        registerPloneClientFactory({
          getContent: getContentMock,
          getSite: vi.fn().mockResolvedValue({ data: {} }),
        });
        const request = new Request(url);
        const context = new RouterContextProvider();
        await initializePloneClientContext(request, context);

        await fetchPloneContent(
          {
            request,
            params: { '*': 'test-content' },
            context,
            pattern,
            url: new URL(url),
          },
          vi.fn(),
        );

        const args = getContentMock.mock.calls[0][0];
        expect(args.path).toBe('/test-content');
        expect(args.version ?? null).toBe(version);
      },
    );

    it('throws when content is not found', async () => {
      const getContentMock = vi
        .fn()
        .mockRejectedValue({ data: undefined, status: 500 });
      const getSiteMock = vi.fn().mockResolvedValue({ data: {} });
      config.settings.apiPath = 'http://example.com';
      registerPloneClientFactory({
        getContent: getContentMock,
        getSite: getSiteMock,
      });
      const request = new Request('http://example.com');
      const context = new RouterContextProvider();
      const nextMock = vi.fn();

      await initializePloneClientContext(request, context);

      try {
        await fetchPloneContent(
          {
            request,
            params: {},
            context,
            pattern: '/',
            url: new URL(request.url),
          },
          nextMock,
        );
      } catch (err: any) {
        expect(err.init.status).toEqual(500);
      }
    });

    it('throws when site is not found', async () => {
      const getContentMock = vi.fn().mockResolvedValue({ data: {} });
      const getSiteMock = vi
        .fn()
        .mockRejectedValue({ data: undefined, status: 500 });
      config.settings.apiPath = 'http://example.com';
      registerPloneClientFactory({
        getContent: getContentMock,
        getSite: getSiteMock,
      });
      const request = new Request('http://example.com');
      const context = new RouterContextProvider();
      const nextMock = vi.fn();

      await initializePloneClientContext(request, context);

      try {
        await fetchPloneContent(
          {
            request,
            params: {},
            context,
            pattern: '/',
            url: new URL(request.url),
          },
          nextMock,
        );
      } catch (err: any) {
        expect(err.init.status).toEqual(500);
      }
    });

    it('sets ploneUserContext to null when no token is provided', async () => {
      const getContentMock = vi.fn().mockResolvedValue({ data: {} });
      const getSiteMock = vi.fn().mockResolvedValue({ data: {} });
      const getUserMock = vi.fn();
      config.settings.apiPath = 'http://example.com';
      registerPloneClientFactory({
        getContent: getContentMock,
        getSite: getSiteMock,
        getUser: getUserMock,
      });
      const request = new Request('http://example.com');
      const context = new RouterContextProvider();
      const nextMock = vi.fn();

      await initializePloneClientContext(request, context);

      await fetchPloneContent(
        {
          request,
          params: {},
          context,
          pattern: '/',
          url: new URL(request.url),
        },
        nextMock,
      );

      expect(getUserMock).not.toHaveBeenCalled();
      expect(context.get(ploneUserContext)).toBeNull();
    });

    it('fetches user and sets ploneUserContext when token is valid', async () => {
      const mockUser = { data: { id: 'testuser', fullname: 'Test User' } };
      const getContentMock = vi.fn().mockResolvedValue({ data: {} });
      const getSiteMock = vi.fn().mockResolvedValue({ data: {} });
      const getUserMock = vi.fn().mockResolvedValue(mockUser);
      config.settings.apiPath = 'http://example.com';
      registerPloneClientFactory({
        getContent: getContentMock,
        getSite: getSiteMock,
        getUser: getUserMock,
      });
      vi.mocked(getAuthFromRequest).mockResolvedValue('valid.jwt.token');
      vi.mocked(jwtDecode).mockReturnValue({
        sub: 'testuser',
        exp: 9999999999,
        fullname: 'Test User',
      });
      const request = new Request('http://example.com');
      const context = new RouterContextProvider();
      const nextMock = vi.fn();

      await initializePloneClientContext(request, context);

      await fetchPloneContent(
        {
          request,
          params: {},
          context,
          pattern: '/',
          url: new URL(request.url),
        },
        nextMock,
      );

      expect(getUserMock).toHaveBeenCalledWith({ id: 'testuser' });
      expect(context.get(ploneUserContext)).toEqual(mockUser.data);
      expect(getContentMock).toHaveBeenCalledWith({
        path: '/',
        expand: [
          'navroot',
          'breadcrumbs',
          'navigation',
          'actions',
          'translations',
          'types',
        ],
      });
    });

    it('keeps content and site loading successful when user fetch fails', async () => {
      const getContentMock = vi.fn().mockResolvedValue({ data: {} });
      const getSiteMock = vi.fn().mockResolvedValue({ data: {} });
      const getUserMock = vi.fn().mockRejectedValue(new Error('User failed'));
      config.settings.apiPath = 'http://example.com';
      registerPloneClientFactory({
        getContent: getContentMock,
        getSite: getSiteMock,
        getUser: getUserMock,
      });
      vi.mocked(getAuthFromRequest).mockResolvedValue('valid.jwt.token');
      vi.mocked(jwtDecode).mockReturnValue({
        sub: 'testuser',
        exp: 9999999999,
        fullname: 'Test User',
      });
      const request = new Request('http://example.com');
      const context = new RouterContextProvider();
      const nextMock = vi.fn();

      await initializePloneClientContext(request, context);

      await fetchPloneContent(
        {
          request,
          params: {},
          context,
          pattern: '/',
          url: new URL(request.url),
        },
        nextMock,
      );

      expect(getContentMock).toHaveBeenCalledWith({
        path: '/',
        expand: [
          'navroot',
          'breadcrumbs',
          'navigation',
          'actions',
          'translations',
          'types',
        ],
      });
      expect(getSiteMock).toHaveBeenCalled();
      expect(getUserMock).toHaveBeenCalledWith({ id: 'testuser' });
      expect(context.get(ploneUserContext)).toBeNull();
      // The backend didn't refuse the token.
      expect(context.get(ploneAuthRefusedContext)).toBe(false);
    });

    it('does not fetch user when token has no sub field', async () => {
      const getContentMock = vi.fn().mockResolvedValue({ data: {} });
      const getSiteMock = vi.fn().mockResolvedValue({ data: {} });
      const getUserMock = vi.fn();
      config.settings.apiPath = 'http://example.com';
      registerPloneClientFactory({
        getContent: getContentMock,
        getSite: getSiteMock,
        getUser: getUserMock,
      });
      vi.mocked(getAuthFromRequest).mockResolvedValue('token.without.sub');
      vi.mocked(jwtDecode).mockReturnValue({ exp: 9999999999 });
      const request = new Request('http://example.com');
      const context = new RouterContextProvider();
      const nextMock = vi.fn();

      await initializePloneClientContext(request, context);

      await fetchPloneContent(
        {
          request,
          params: {},
          context,
          pattern: '/',
          url: new URL(request.url),
        },
        nextMock,
      );

      expect(getUserMock).not.toHaveBeenCalled();
      expect(context.get(ploneUserContext)).toBeNull();
      expect(getContentMock).toHaveBeenCalledWith({
        path: '/',
        expand: [
          'navroot',
          'breadcrumbs',
          'navigation',
          'actions',
          'translations',
        ],
      });
    });

    it('handles JWT decode errors gracefully and proceeds without user', async () => {
      const getContentMock = vi.fn().mockResolvedValue({ data: {} });
      const getSiteMock = vi.fn().mockResolvedValue({ data: {} });
      const getUserMock = vi.fn();
      config.settings.apiPath = 'http://example.com';
      registerPloneClientFactory({
        getContent: getContentMock,
        getSite: getSiteMock,
        getUser: getUserMock,
      });
      vi.mocked(getAuthFromRequest).mockResolvedValue('malformed.token');
      vi.mocked(jwtDecode).mockImplementation(() => {
        throw new Error('Invalid token');
      });
      const request = new Request('http://example.com');
      const context = new RouterContextProvider();
      const nextMock = vi.fn();

      await initializePloneClientContext(request, context);

      await fetchPloneContent(
        {
          request,
          params: {},
          context,
          pattern: '/',
          url: new URL(request.url),
        },
        nextMock,
      );

      expect(getUserMock).not.toHaveBeenCalled();
      expect(context.get(ploneUserContext)).toBeNull();
    });

    it('retries anonymously after a 401 and clears the auth cookie context', async () => {
      config.settings.apiExpanders = [
        ...config.settings.apiExpanders,
        {
          match: '',
          expand: ['navigation'],
          params: { 'expand.navigation.depth': 3 },
        },
        {
          match: '',
          expand: ['my-profile'],
          params: { 'expand.my-profile.full': true },
          authenticated: true,
        },
      ];
      const authContent = vi
        .fn()
        .mockRejectedValueOnce({ data: undefined, status: 401 });
      const authSite = vi.fn().mockResolvedValue({ data: {} });
      const anonymousContent = vi.fn().mockResolvedValueOnce({
        data: { '@id': 'http://example.com/', title: 'Home' },
      });
      const anonymousSite = vi
        .fn()
        .mockResolvedValueOnce({ data: { '@id': 'http://example.com/' } });
      config.settings.apiPath = 'http://example.com';
      const initializeMock = vi
        .fn()
        .mockReturnValueOnce({
          getContent: authContent,
          getSite: authSite,
          getUser: vi.fn().mockResolvedValue(null),
        })
        .mockReturnValueOnce({
          getContent: anonymousContent,
          getSite: anonymousSite,
          getUser: vi.fn().mockResolvedValue(null),
        });
      config.registerUtility({
        name: 'ploneClient',
        type: 'client',
        method: () =>
          ({
            prototype: {},
            initialize: initializeMock,
          }) as any,
      });
      vi.mocked(getAuthFromRequest).mockResolvedValue('expired.jwt.token');
      vi.mocked(jwtDecode).mockReturnValue({
        sub: 'testuser',
        exp: 9999999999,
        fullname: 'Test User',
      });
      const request = new Request('http://example.com');
      const context = new RouterContextProvider();
      const nextMock = vi.fn();

      await initializePloneClientContext(request, context);

      await fetchPloneContent(
        {
          request,
          params: {},
          context,
          pattern: '/',
          url: new URL(request.url),
        },
        nextMock,
      );

      expect(authContent).toHaveBeenCalledWith({
        path: '/',
        expand: [
          'navroot',
          'breadcrumbs',
          'navigation',
          'actions',
          'translations',
          'types',
          'my-profile',
        ],
        expandParams: {
          'expand.navigation.depth': 3,
          'expand.my-profile.full': true,
        },
      });
      expect(anonymousContent).toHaveBeenCalledWith({
        path: '/',
        expand: [
          'navroot',
          'breadcrumbs',
          'navigation',
          'actions',
          'translations',
        ],
        expandParams: { 'expand.navigation.depth': 3 },
      });
      expect(context.get(ploneContentContext)).toEqual({
        '@id': '/',
        title: 'Home',
      });
      expect(context.get(ploneUserContext)).toBeNull();
      expect(context.get(ploneAuthRefusedContext)).toBe(true);
    });

    it('redirects when getContent throws a 3xx error with location', async () => {
      const getContentMock = vi
        .fn()
        .mockRejectedValue({ status: 301, location: '/new-path' });
      const getSiteMock = vi.fn().mockResolvedValue({ data: {} });
      config.settings.apiPath = 'http://example.com';
      registerPloneClientFactory({
        getContent: getContentMock,
        getSite: getSiteMock,
      });
      const request = new Request('http://example.com');
      const context = new RouterContextProvider();
      const nextMock = vi.fn();

      await initializePloneClientContext(request, context);

      const result = await fetchPloneContent(
        {
          request,
          params: {},
          context,
          pattern: '/',
          url: new URL(request.url),
        },
        nextMock,
      );

      expect(result).toBeInstanceOf(Response);
      expect((result as Response).status).toBe(301);
      expect((result as Response).headers.get('Location')).toBe('/new-path');
    });

    it('throws content error when error has 3xx status but no location', async () => {
      const getContentMock = vi.fn().mockRejectedValue({ status: 301 });
      const getSiteMock = vi.fn().mockResolvedValue({ data: {} });
      config.settings.apiPath = 'http://example.com';
      registerPloneClientFactory({
        getContent: getContentMock,
        getSite: getSiteMock,
      });
      const request = new Request('http://example.com');
      const context = new RouterContextProvider();
      const nextMock = vi.fn();

      await initializePloneClientContext(request, context);

      await expect(() =>
        fetchPloneContent(
          {
            request,
            params: {},
            context,
            pattern: '/',
            url: new URL(request.url),
          },
          nextMock,
        ),
      ).rejects.toMatchObject({ init: { status: 301 } });
    });

    // The multilingual root redirect: on a site whose /@site reads
    // features.multilingual, the site root is managed, never visited — a
    // request for / goes to the default language root, as Plone's language
    // switcher view and Volto's MultilingualRedirector send it.
    const multilingualSiteSetup = (site: Record<string, unknown>) => {
      const getContentMock = vi.fn().mockResolvedValue({
        data: { '@id': 'http://example.com/', title: 'Site' },
      });
      const getSiteMock = vi.fn().mockResolvedValue({ data: site });
      config.settings.apiPath = 'http://example.com';
      registerPloneClientFactory({
        getContent: getContentMock,
        getSite: getSiteMock,
      });
    };

    // `url` is what React Router hands the middleware: the normalised path of
    // the request (a `.data` suffix already stripped). It defaults to the
    // request's own URL, as it is for a document request.
    const runFetchAt = async (
      requestPath: string,
      starParam: string,
      normalisedUrl?: URL,
    ) => {
      const request = new Request(`http://example.com${requestPath}`);
      const context = new RouterContextProvider();
      await initializePloneClientContext(request, context);
      return fetchPloneContent(
        {
          request,
          params: { '*': starParam },
          context,
          pattern: requestPath,
          url: normalisedUrl ?? new URL(request.url),
        },
        vi.fn(),
      );
    };

    it('redirects the site root to the default language root on a multilingual site', async () => {
      multilingualSiteSetup({
        features: { multilingual: true },
        'plone.default_language': 'en',
      });
      const result = await runFetchAt('/', '');
      expect(result).toBeInstanceOf(Response);
      expect((result as Response).status).toBe(302);
      expect((result as Response).headers.get('Location')).toBe('/en');
    });

    it('redirects the site root to a hyphenated default language root', async () => {
      multilingualSiteSetup({
        features: { multilingual: true },
        'plone.default_language': 'pt-br',
      });
      const result = await runFetchAt('/', '');
      expect((result as Response).headers.get('Location')).toBe('/pt-br');
    });

    it('redirects a root data request too — keyed on the normalised url, not the raw request path', async () => {
      multilingualSiteSetup({
        features: { multilingual: true },
        'plone.default_language': 'en',
      });
      const result = await runFetchAt(
        '/_.data',
        '',
        new URL('http://example.com/'),
      );
      expect(result).toBeInstanceOf(Response);
      expect((result as Response).headers.get('Location')).toBe('/en');
    });

    it('leaves the site root alone on a monolingual site', async () => {
      multilingualSiteSetup({
        features: { multilingual: false },
        'plone.default_language': 'en',
      });
      const request = new Request('http://example.com/');
      const context = new RouterContextProvider();
      await initializePloneClientContext(request, context);
      const result = await fetchPloneContent(
        {
          request,
          params: { '*': '' },
          context,
          pattern: '/',
          url: new URL(request.url),
        },
        vi.fn(),
      );
      expect(result).toBeUndefined();
      expect(context.get(ploneContentContext)).toEqual({
        '@id': '/',
        title: 'Site',
      });
    });

    it('leaves a language root alone', async () => {
      multilingualSiteSetup({
        features: { multilingual: true },
        'plone.default_language': 'en',
      });
      expect(await runFetchAt('/en', 'en')).toBeUndefined();
    });

    it('leaves the login page alone although its splat is empty', async () => {
      multilingualSiteSetup({
        features: { multilingual: true },
        'plone.default_language': 'en',
      });
      expect(await runFetchAt('/login', '')).toBeUndefined();
    });

    const multilingualSite = {
      features: { multilingual: true },
      'plone.default_language': 'en',
    } as any;

    it('multilingualRootRedirect targets the default language root from the site root only', () => {
      expect(multilingualRootRedirect('/', multilingualSite)).toBe('/en');
      expect(multilingualRootRedirect('/en', multilingualSite)).toBeUndefined();
      expect(
        multilingualRootRedirect('/login', multilingualSite),
      ).toBeUndefined();
      expect(
        multilingualRootRedirect('/@@contents', multilingualSite),
      ).toBeUndefined();
    });

    it('multilingualRootRedirect does nothing on a monolingual site or without a default language', () => {
      expect(
        multilingualRootRedirect('/', {
          features: { multilingual: false },
          'plone.default_language': 'en',
        } as any),
      ).toBeUndefined();
      expect(
        multilingualRootRedirect('/', {
          features: { multilingual: true },
        } as any),
      ).toBeUndefined();
      expect(multilingualRootRedirect('/', {} as any)).toBeUndefined();
    });

    it('multilingualRootRedirect refuses a default language that is not a language token', () => {
      expect(
        multilingualRootRedirect('/', {
          features: { multilingual: true },
          'plone.default_language': '/evil.example',
        } as any),
      ).toBeUndefined();
      expect(
        multilingualRootRedirect('/', {
          features: { multilingual: true },
          'plone.default_language': 'zh-cn',
        } as any),
      ).toBe('/zh-cn');
    });

    it('redirects the site root after the anonymous retry of an expired cookie', async () => {
      const authContent = vi
        .fn()
        .mockRejectedValueOnce({ data: undefined, status: 401 });
      const authSite = vi.fn().mockResolvedValue({ data: {} });
      const anonymousContent = vi.fn().mockResolvedValueOnce({
        data: { '@id': 'http://example.com/', title: 'Site' },
      });
      const anonymousSite = vi.fn().mockResolvedValueOnce({
        data: {
          features: { multilingual: true },
          'plone.default_language': 'en',
        },
      });
      config.settings.apiPath = 'http://example.com';
      const initializeMock = vi
        .fn()
        .mockReturnValueOnce({
          getContent: authContent,
          getSite: authSite,
          getUser: vi.fn().mockResolvedValue(null),
        })
        .mockReturnValueOnce({
          getContent: anonymousContent,
          getSite: anonymousSite,
          getUser: vi.fn().mockResolvedValue(null),
        });
      config.registerUtility({
        name: 'ploneClient',
        type: 'client',
        method: () =>
          ({
            prototype: {},
            initialize: initializeMock,
          }) as any,
      });
      vi.mocked(getAuthFromRequest).mockResolvedValue('expired.jwt.token');
      vi.mocked(jwtDecode).mockReturnValue({
        sub: 'testuser',
        exp: 9999999999,
        fullname: 'Test User',
      });
      const request = new Request('http://example.com/');
      const context = new RouterContextProvider();
      await initializePloneClientContext(request, context);

      const result = await fetchPloneContent(
        {
          request,
          params: { '*': '' },
          context,
          pattern: '/',
          url: new URL(request.url),
        },
        vi.fn(),
      );

      expect(result).toBeInstanceOf(Response);
      expect((result as Response).headers.get('Location')).toBe('/en');
      expect(context.get(ploneAuthRefusedContext)).toBe(true);
    });

    const anonymous401Setup = () => {
      const getContentMock = vi
        .fn()
        .mockRejectedValue({ data: undefined, status: 401 });
      const getSiteMock = vi.fn().mockResolvedValue({ data: {} });
      config.settings.apiPath = 'http://example.com';
      registerPloneClientFactory({
        getContent: getContentMock,
        getSite: getSiteMock,
      });
    };

    const runFetchFor = async (starParam: string) => {
      const request = new Request(`http://example.com/${starParam}`);
      const context = new RouterContextProvider();
      await initializePloneClientContext(request, context);
      return fetchPloneContent(
        {
          request,
          params: { '*': starParam },
          context,
          pattern: `/${starParam}`,
          url: new URL(request.url),
        },
        vi.fn(),
      );
    };

    it('sends an anonymous 401 to the login page with the path as return_url', async () => {
      anonymous401Setup();
      const result = await runFetchFor('en/press');
      expect(result).toBeInstanceOf(Response);
      expect((result as Response).status).toBe(302);
      expect((result as Response).headers.get('Location')).toBe(
        '/login?return_url=%2Fen%2Fpress',
      );
    });

    it('sends an anonymous 401 on the site root to the login page', async () => {
      anonymous401Setup();
      const result = await runFetchFor('');
      expect((result as Response).headers.get('Location')).toBe(
        '/login?return_url=%2F',
      );
    });

    it('does not redirect /login to itself when the site root is private', async () => {
      anonymous401Setup();
      const request = new Request('http://example.com/login');
      const context = new RouterContextProvider();
      await initializePloneClientContext(request, context);
      await expect(() =>
        fetchPloneContent(
          {
            request,
            params: {},
            context,
            pattern: '/login',
            url: new URL(request.url),
          },
          vi.fn(),
        ),
      ).rejects.toMatchObject({ init: { status: 401 } });
    });

    const tokenBearing401Setup = (
      exp: number,
      getUser = vi.fn().mockResolvedValue({ data: { id: 'salomon' } }),
      getContent = vi.fn().mockRejectedValue({ data: undefined, status: 401 }),
    ) => {
      vi.mocked(getAuthFromRequest).mockResolvedValue('some.jwt.token');
      vi.mocked(jwtDecode).mockReturnValue({ sub: 'salomon', exp } as any);
      config.settings.apiPath = 'http://example.com';
      registerPloneClientFactory({
        getContent,
        getSite: vi.fn().mockResolvedValue({ data: {} }),
        getUser,
      });
    };

    const refusedUser = () => vi.fn().mockRejectedValue({ status: 401 });

    it('sends a live token that the backend refuses to the login page', async () => {
      tokenBearing401Setup(Date.now() / 1000 + 3600, refusedUser());
      const result = (await runFetchFor('en/press')) as Response;
      expect(result.headers.get('Location')).toBe(
        '/login?return_url=%2Fen%2Fpress',
      );
      expectNoCookies(result);
    });

    it.each([
      ['refuses', refusedUser, true],
      ['accepts', () => vi.fn().mockResolvedValue({ data: {} }), false],
    ])(
      'tells the routes of a public page whether the backend %s the token',
      async (_, getUser, refused) => {
        tokenBearing401Setup(
          Date.now() / 1000 + 3600,
          getUser(),
          vi.fn().mockResolvedValue({ data: {} }),
        );
        const request = new Request('http://example.com/login');
        const context = new RouterContextProvider();
        await initializePloneClientContext(request, context);
        await fetchPloneContent(
          {
            request,
            params: {},
            context,
            pattern: '/login',
            url: new URL(request.url),
          },
          vi.fn(),
        );
        expect(context.get(ploneAuthRefusedContext)).toBe(refused);
      },
    );

    it('keeps the 401 page for a live token without permission', async () => {
      tokenBearing401Setup(Date.now() / 1000 + 3600);
      await expect(() => runFetchFor('en/press')).rejects.toMatchObject({
        init: { status: 401 },
      });
    });

    it('sends an expired token to the login page', async () => {
      tokenBearing401Setup(Date.now() / 1000 - 60);
      const result = await runFetchFor('en/press');
      expect(result).toBeInstanceOf(Response);
      expect((result as Response).headers.get('Location')).toBe(
        '/login?return_url=%2Fen%2Fpress',
      );
      expectNoCookies(result as Response);
    });

    it("doesn't ask for the lock of an item with a refused token", async () => {
      const createLock = vi.fn();
      vi.mocked(getAuthFromRequest).mockResolvedValue('some.jwt.token');
      vi.mocked(jwtDecode).mockReturnValue({ sub: 'salomon' } as any);
      registerPloneClientFactory({
        getContent: vi.fn().mockResolvedValue({
          data: {
            '@components': { actions: { object: [] } },
            lock: { locked: true, creator: 'jane' },
          },
        }),
        getSite: vi.fn().mockResolvedValue({ data: {} }),
        getUser: refusedUser(),
        createLock,
      });
      await runFetchFor('en/press');
      expect(createLock).not.toHaveBeenCalled();
    });

    describe('for a submission, whose action answers the form', () => {
      const submitTo = async (starParam: string) => {
        const request = new Request(
          `http://example.com/@@edit/${starParam}.data`,
          { method: 'PATCH', body: '{}' },
        );
        const context = new RouterContextProvider();
        await initializePloneClientContext(request, context);
        return fetchPloneContent(
          {
            request,
            params: { '*': starParam },
            context,
            pattern: '/@@edit/*',
            url: new URL(request.url),
          },
          vi.fn(),
        );
      };

      it('does not redirect without a token', async () => {
        anonymous401Setup();
        expect(await submitTo('en/press')).toBeUndefined();
      });

      it('does not redirect with an expired token', async () => {
        tokenBearing401Setup(Date.now() / 1000 - 60);
        expect(await submitTo('en/press')).toBeUndefined();
      });
    });

    it('builds the login redirect like Volto', () => {
      expect(unauthorizedLoginRedirect('/en/internal')).toBe(
        '/login?return_url=%2Fen%2Finternal',
      );
      expect(unauthorizedLoginRedirect('/', '/login')).toBeUndefined();
    });
  });

  describe('restoreEditAction', () => {
    const lock = { locked: true, stealable: true, creator: 'jane' };
    const restore = async ({
      userId = 'john',
      content = {},
      createLock = vi.fn().mockResolvedValue({ data: lock }),
    }: {
      userId?: string;
      content?: Record<string, unknown>;
      createLock?: ReturnType<typeof vi.fn>;
    } = {}) => {
      const deleteLock = vi.fn().mockResolvedValue({});
      const item: any = {
        '@id': 'http://example.com/news',
        '@components': { actions: { object: [{ id: 'view' }] } },
        lock,
        ...content,
      };
      await restoreEditAction(
        { createLock, deleteLock } as any,
        item,
        '/news',
        userId,
      );
      return {
        actions: item['@components'].actions.object.map(({ id }: any) => id),
        createLock,
        deleteLock,
      };
    };

    it('gives the action back to a user who can edit the item', async () => {
      const { actions, createLock, deleteLock } = await restore();
      expect(actions).toEqual(['view', 'edit']);
      expect(createLock).toHaveBeenCalledWith({ path: '/news', data: {} });
      expect(deleteLock).not.toHaveBeenCalled();
    });

    it('does not give it to a user without the permission', async () => {
      const { actions } = await restore({
        createLock: vi.fn().mockRejectedValue({ status: 401 }),
      });
      expect(actions).toEqual(['view']);
    });

    it('does not keep a lock that it got by accident', async () => {
      const { actions, deleteLock } = await restore({
        createLock: vi
          .fn()
          .mockResolvedValue({ data: { ...lock, creator: 'john' } }),
      });
      expect(actions).toEqual(['view', 'edit']);
      expect(deleteLock).toHaveBeenCalledWith({ path: '/news', data: {} });
    });

    it.each([
      ['an anonymous visitor', { userId: '' }],
      ["the user's own lock", { userId: 'jane' }],
      ['an unlocked item', { content: { lock: { locked: false } } }],
      ['an item that cannot be locked', { content: { lock: {} } }],
      [
        'an original with a working copy',
        { content: { lock: { ...lock, name: 'iterate.lock' } } },
      ],
    ])('asks the backend nothing for %s', async (_, options) => {
      const { actions, createLock } = await restore(options);
      expect(actions).toEqual(['view']);
      expect(createLock).not.toHaveBeenCalled();
    });
  });

  describe('linkMiddleware', () => {
    it('leaves a submission to its action', async () => {
      const context = new RouterContextProvider();
      const url = 'http://example.com/@@edit/link';
      const args = {
        request: new Request(url, { method: 'PATCH', body: '{}' }),
        context,
        params: {},
        pattern: '/@@edit/*',
        url: new URL(url),
      };
      // The context has no content, as after an expired session.
      expect(await linkMiddleware(args, vi.fn())).toBeUndefined();
    });

    const makeArgs = (context: RouterContextProvider) => ({
      request: new Request('http://example.com/link'),
      context,
      params: {},
      pattern: '/link',
      url: new URL('http://example.com/link'),
    });

    it('redirects to remoteUrl when content is a Link without edit permission', async () => {
      const context = new RouterContextProvider();
      context.set(ploneContentContext, {
        '@type': 'Link',
        remoteUrl: 'https://external.example.com',
        '@components': {
          actions: {
            // @ts-expect-error
            object: [{ id: 'view' }, { id: 'history' }],
          },
        },
      });

      const result = await linkMiddleware(makeArgs(context), vi.fn());

      expect(result).toBeInstanceOf(Response);
      expect((result as Response).status).toBe(302);
      expect((result as Response).headers.get('Location')).toBe(
        'https://external.example.com',
      );
    });

    it('does not redirect when content is a Link with edit permission', async () => {
      const context = new RouterContextProvider();
      context.set(ploneContentContext, {
        '@type': 'Link',
        remoteUrl: 'https://external.example.com',
        '@components': {
          actions: {
            // @ts-expect-error
            object: [{ id: 'view' }, { id: 'edit' }],
          },
        },
      });

      const result = await linkMiddleware(makeArgs(context), vi.fn());

      expect(result).toBeUndefined();
    });

    it('does not redirect when content is not a Link type', async () => {
      const context = new RouterContextProvider();
      context.set(ploneContentContext, {
        '@type': 'Document',
        '@components': {
          actions: {
            // @ts-expect-error
            object: [{ id: 'view' }],
          },
        },
      });

      const result = await linkMiddleware(makeArgs(context), vi.fn());

      expect(result).toBeUndefined();
    });

    it('does nothing for resource routes, without content', async () => {
      const context = new RouterContextProvider();

      const result = await linkMiddleware(
        { ...makeArgs(context), pattern: '@reset-fetcher' },
        vi.fn(),
      );

      expect(result).toBeUndefined();
    });
  });

  describe('isResourcePattern', () => {
    it('matches a segment that starts with a single @', () => {
      expect(isResourcePattern('@search/*')).toBe(true);
      expect(isResourcePattern('@@contents/@delete/*')).toBe(true);
      expect(isResourcePattern('@layers.css')).toBe(true);
      expect(isResourcePattern('@@edit/*')).toBe(false);
      expect(isResourcePattern('@@contents/*')).toBe(false);
      expect(isResourcePattern('*')).toBe(false);
    });
  });

  describe('routeSkipsContent', () => {
    it('skips resource routes and the health check', () => {
      expect(routeSkipsContent('@objectBrowserWidget/*')).toBe(true);
      expect(routeSkipsContent('/@objectBrowserWidget/*')).toBe(true);
      expect(routeSkipsContent('@@contents/@delete/*')).toBe(true);
      expect(routeSkipsContent('@reset-fetcher')).toBe(true);
      expect(routeSkipsContent('ok')).toBe(true);
      expect(routeSkipsContent('/ok')).toBe(true);
      expect(routeSkipsContent('robots.txt')).toBe(true);
      expect(routeSkipsContent('sitemap.xml.gz')).toBe(true);
      expect(routeSkipsContent('sitemap-index.xml')).toBe(true);
      expect(routeSkipsContent('sitemap.xml')).toBe(true);
      expect(routeSkipsContent('site.webmanifest')).toBe(true);
      expect(routeSkipsContent('@@edit/*')).toBe(false);
      expect(routeSkipsContent('*')).toBe(false);
      expect(routeSkipsContent('/')).toBe(false);
      // A content item named `ok` is matched by the content route.
      expect(routeSkipsContent('folder/ok')).toBe(false);
      expect(routeSkipsContent('folder/robots.txt')).toBe(false);
    });
  });

  describe('contentResourceMiddleware', () => {
    const resource = vi.fn(async () => new Response('resource'));

    beforeEach(() => {
      config.registerUtility({
        type: 'contentResource',
        name: '@blocks-schema',
        method: resource,
      });
    });

    afterEach(() => {
      resource.mockClear();
      delete (config as any)._data.utilities.contentResource;
    });

    it('splits the content path from the resource', () => {
      expect(matchContentResource('/news/2026/@blocks-schema')).toEqual({
        method: resource,
        path: '/news/2026',
        subpath: undefined,
      });
      expect(matchContentResource('/news/@blocks-schema/teaser')).toEqual({
        method: resource,
        path: '/news',
        subpath: 'teaser',
      });
    });

    it('only matches registered resources below a content path', () => {
      // Without a content path, it's a resource route.
      expect(matchContentResource('/@blocks-schema')).toBeUndefined();
      expect(matchContentResource('/@blocks-schema/teaser')).toBeUndefined();
      expect(matchContentResource('/news/@other')).toBeUndefined();
      expect(matchContentResource('/news/@@blocks-schema')).toBeUndefined();
      expect(matchContentResource('/news/blocks-schema')).toBeUndefined();
    });

    it('answers with the resource', async () => {
      const request = new Request(
        'http://localhost/news/@blocks-schema/teaser',
      );
      const response = await contentResourceMiddleware(
        {
          request,
          params: { '*': 'news/@blocks-schema/teaser' },
          context: new RouterContextProvider(),
        } as any,
        vi.fn(),
      );

      expect(await (response as Response).text()).toBe('resource');
      expect(resource).toHaveBeenCalledWith({
        request,
        path: '/news',
        subpath: 'teaser',
      });
    });

    it('lets other requests through', async () => {
      const response = await contentResourceMiddleware(
        {
          request: new Request('http://localhost/news'),
          params: { '*': 'news' },
          context: new RouterContextProvider(),
        } as any,
        vi.fn(),
      );
      expect(response).toBeUndefined();
      expect(resource).not.toHaveBeenCalled();
    });
  });
});
