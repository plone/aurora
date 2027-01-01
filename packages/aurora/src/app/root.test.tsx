import { expect, describe, it, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createRoutesStub, data, RouterContextProvider } from 'react-router';
import config from '@plone/registry';
import { getAuthFromRequest, setAuthOnResponse } from '@plone/react-router';
import { Layout, ErrorBoundary } from './root';
import { loader } from './root.server';
import {
  ploneClientContext,
  ploneClearAuthCookieContext,
  ploneContentContext,
  ploneSiteContext,
} from './middleware.server';
import { migrateContent } from './config/server/content-migrations.server';
import { renderWithI18n } from '../../tests/testHelpers';

vi.mock('./i18next.server', () => ({
  i18nextMiddleware: vi.fn(),
  getLocale: vi.fn().mockReturnValue('en'),
}));

/** The `Cookie` header of a session with a token. */
const sessionCookies = async (token: string) =>
  (await setAuthOnResponse(new Response(), token)).headers
    .getSetCookie()
    .map((header) => header.split(';')[0])
    .join('; ');

async function renderStub() {
  const Stub = createRoutesStub([
    {
      id: 'root',
      path: '/',
      Component: () => (
        <Layout>
          <p>Root Layout</p>
        </Layout>
      ),
      // a fallback is needed
      HydrateFallback: () => <></>,
      loader() {
        return {
          content: {},
          locale: 'en',
        };
      },
    },
  ]);

  await renderWithI18n(<Stub initialEntries={['/']} />);
}

const registerSomersaultBlockMigrations = () => {
  config.registerUtility({
    name: 'testSomersaultBlockMigrationTitle',
    type: 'somersaultBlockMigration',
    method: ({ block, content }) =>
      block['@type'] === 'title'
        ? [
            {
              type: 'title',
              children: [
                {
                  text: typeof content.title === 'string' ? content.title : '',
                },
              ],
            },
          ]
        : [],
  });

  config.registerUtility({
    name: 'testSomersaultBlockMigrationLegacyValue',
    type: 'somersaultBlockMigration',
    method: ({ block }) => (Array.isArray(block.value) ? block.value : []),
  });
};

afterEach(() => {
  vi.restoreAllMocks();
  config.settings = {};
  const utilities = config.utilities as Partial<Record<string, unknown>>;
  delete utilities.client;
  delete utilities.somersaultBlockMigration;
  delete utilities.somersaultMigration;
  delete utilities.rootContentSubRequest;
  delete utilities.rootLoaderData;
});

describe('loader', () => {
  it('should return content and site from context', async () => {
    config.settings.defaultLanguage = 'en';
    config.settings.supportedLanguages = ['en'];
    const mockContent = { '@id': 'http://example.com/', title: 'Home' };
    const mockSite = { '@id': 'http://example.com/' };
    const request = new Request('http://example.com');
    const context = new RouterContextProvider();
    context.set(ploneClientContext, {} as any);
    context.set(ploneContentContext, mockContent as any);
    context.set(ploneSiteContext, mockSite as any);

    const result = await loader({
      request,
      params: {},
      context,
      pattern: '/',
      url: new URL(request.url),
    });

    expect(result.data.locale).toBe('en');
    expect(result.data.content).toBeDefined();
    expect(result.data.site).toBeDefined();
  });

  it('should return content for a non-root path', async () => {
    config.settings.defaultLanguage = 'en';
    config.settings.supportedLanguages = ['en'];
    const mockContent = {
      '@id': 'http://example.com/test-content',
      title: 'Test',
    };
    const mockSite = { '@id': 'http://example.com/' };
    const request = new Request('http://example.com/test-content');
    const context = new RouterContextProvider();
    context.set(ploneClientContext, {} as any);
    context.set(ploneContentContext, mockContent as any);
    context.set(ploneSiteContext, mockSite as any);

    const result = await loader({
      request,
      params: { '*': 'test-content' },
      context,
      pattern: '/test-content',
      url: new URL(request.url),
    });

    expect(result.data.locale).toBe('en');
    expect(result.data.content).toBeDefined();
    expect(result.data.site).toBeDefined();
  });

  it('drops the token that the backend refused, and no newer one', async () => {
    config.settings.defaultLanguage = 'en';
    config.settings.supportedLanguages = ['en'];
    const mockContent = { '@id': 'http://example.com/', title: 'Home' };
    const mockSite = { '@id': 'http://example.com/' };
    const withToken = async (token: string, cookies = '') => {
      return new Request('http://example.com', {
        headers: { Cookie: `${await sessionCookies(token)}; ${cookies}` },
      });
    };
    const request = await withToken('old');
    const context = new RouterContextProvider();
    context.set(ploneClientContext, {} as any);
    context.set(ploneContentContext, mockContent as any);
    context.set(ploneSiteContext, mockSite as any);
    context.set(ploneClearAuthCookieContext, true);

    const result = (await loader({
      request,
      params: {},
      context,
      pattern: '/',
      url: new URL(request.url),
    })) as any;

    expect(result.data.content).toEqual(mockContent);
    // The browser may have got a renewed token before this answer arrives.
    const header = result.init.headers['Set-Cookie'] as string;
    expect(header).not.toMatch(/^aurora_auth=/);
    const [refused] = header.split(';');
    expect(
      await getAuthFromRequest(await withToken('old', refused)),
    ).toBeUndefined();
    expect(await getAuthFromRequest(await withToken('new', refused))).toBe(
      'new',
    );
  });

  describe('session', () => {
    const jwt = (payload: object) =>
      `e30.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.x`;

    const loadSession = async (token?: string, refused = false) => {
      config.settings.defaultLanguage = 'en';
      config.settings.supportedLanguages = ['en'];
      const request = new Request('http://example.com', {
        headers: token ? { Cookie: await sessionCookies(token) } : {},
      });
      const context = new RouterContextProvider();
      context.set(ploneClientContext, {} as any);
      context.set(ploneContentContext, {} as any);
      context.set(ploneSiteContext, {} as any);
      context.set(ploneClearAuthCookieContext, refused);
      const result = await loader({
        request,
        params: {},
        context,
        pattern: '/',
        url: new URL(request.url),
      });
      expect(JSON.stringify(result.data)).not.toContain(token ?? 'e30.');
      return result.data.session;
    };
    const inAnHour = () => Math.floor(Date.now() / 1000) + 3600;

    it('gives the time left, not the token', async () => {
      const exp = inAnHour();
      const session = await loadSession(jwt({ sub: 'admin', exp }));
      expect(session?.expiresAt).toBe(exp);
      expect(session?.expiresIn).toBeGreaterThan(3590);
      expect(session?.expiresIn).toBeLessThanOrEqual(3600);
    });

    it('gives none without a session that ends', async () => {
      expect(await loadSession()).toBeUndefined();
      // The backend's token timeout is 0.
      expect(await loadSession(jwt({ sub: 'admin' }))).toBeUndefined();
      expect(
        await loadSession(jwt({ sub: 'admin', exp: inAnHour() }), true),
      ).toBeUndefined();
    });
  });
});

describe('Layout', () => {
  it('should render the root Layout', async () => {
    await renderStub();
    expect(await screen.findByText('Root Layout')).toBeInTheDocument();
  });
});

describe('ErrorBoundary', () => {
  // The app re-exports it from its `root.tsx`, so React Router doesn't pass it
  // the error as a prop: it has to read it from the route.
  const renderRouteError = (thrown: unknown) => {
    const Stub = createRoutesStub([
      {
        path: '/',
        loader() {
          throw thrown;
        },
        Component: () => null,
        ErrorBoundary,
      },
    ]);
    render(<Stub />);
  };

  it('renders the message of an error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    renderRouteError(new Error('Test error'));

    expect(await screen.findByText('Test error')).toBeInTheDocument();
  });

  it('renders the status of an error response', async () => {
    renderRouteError(data('Content Not Found', { status: 500 }));

    expect(await screen.findByText('500')).toBeInTheDocument();
    expect(
      screen.getByText(
        'The server encountered an internal error. Did you start the backend?',
      ),
    ).toBeInTheDocument();
  });
});

it('should place the migrated title block in the legacy block order', async () => {
  const mockContent = {
    '@id': 'http://example.com/',
    title: 'Page title',
    blocks: {
      a: {
        '@type': 'text',
        value: [{ type: 'p', children: [{ text: 'First block' }] }],
      },
      titleBlock: {
        '@type': 'title',
      },
      b: {
        '@type': 'text',
        value: [{ type: 'p', children: [{ text: 'Second block' }] }],
      },
    },
    blocks_layout: {
      items: ['a', 'titleBlock', 'b'],
    },
  };
  const mockSite = { '@id': 'http://example.com/' };
  const somersaultMigration = vi.fn(({ value }) => value);
  config.settings.defaultLanguage = 'en';
  config.settings.supportedLanguages = ['en'];
  registerSomersaultBlockMigrations();
  config.registerUtility({
    name: 'testSomersaultMigration',
    type: 'somersaultMigration',
    method: somersaultMigration,
  });
  const request = new Request('http://example.com');
  migrateContent(mockContent as any);
  const context = new RouterContextProvider();
  context.set(ploneClientContext, {} as any);
  context.set(ploneContentContext, mockContent as any);
  context.set(ploneSiteContext, mockSite as any);

  const result = await loader({
    request,
    params: {},
    context,
    pattern: '/',
    url: new URL(request.url),
  });

  expect(somersaultMigration).toHaveBeenCalledTimes(1);
  expect(result.data.content.blocks.main).toEqual({
    '@type': 'plate',
    value: [
      {
        type: 'p',
        children: [{ text: 'First block' }],
      },
      {
        id: 'titleBlock',
        type: 'title',
        children: [{ text: 'Page title' }],
      },
      {
        type: 'p',
        children: [{ text: 'Second block' }],
      },
    ],
  });
});

it('should skip somersault migration when the main region already exists', async () => {
  const existingSomersaultValue = [
    {
      type: 'title',
      children: [{ text: 'Already migrated' }],
    },
  ];
  const mockContent = {
    '@id': 'http://example.com/',
    title: 'Page title',
    blocks: {
      main: {
        '@type': 'plate',
        value: existingSomersaultValue,
      },
      a: {
        '@type': 'text',
        value: [{ type: 'p', children: [{ text: 'Legacy block' }] }],
      },
    },
    blocks_layout: {
      items: ['a'],
    },
  };
  const mockSite = { '@id': 'http://example.com/' };
  const somersaultMigration = vi.fn(({ value }) => value);
  config.settings.defaultLanguage = 'en';
  config.settings.supportedLanguages = ['en'];
  registerSomersaultBlockMigrations();
  config.registerUtility({
    name: 'testSomersaultMigration',
    type: 'somersaultMigration',
    method: somersaultMigration,
  });
  const request = new Request('http://example.com');
  migrateContent(mockContent as any);
  const context = new RouterContextProvider();
  context.set(ploneClientContext, {} as any);
  context.set(ploneContentContext, mockContent as any);
  context.set(ploneSiteContext, mockSite as any);
  const result = await loader({
    request,
    params: {},
    context,
    pattern: '/',
    url: new URL(request.url),
  });

  expect(somersaultMigration).not.toHaveBeenCalled();
  expect(result.data.content.blocks.main).toEqual({
    '@type': 'plate',
    value: existingSomersaultValue,
  });
});
