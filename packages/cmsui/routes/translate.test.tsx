import { expect, describe, it, vi, afterEach } from 'vitest';
import config from '@plone/registry';
import { loader, action } from './translate';
import { RouterContextProvider } from 'react-router';
import {
  ploneClientContext,
  ploneContentContext,
} from '@plone/react-router/context';

vi.mock('@plone/react-router', () => ({
  requireAuthCookie: vi.fn().mockResolvedValue('fake-token'),
  hasOpenSession: vi.fn().mockResolvedValue(true),
}));

const mockSchema = {
  title: 'Page',
  fieldsets: [
    { id: 'default', title: 'Default', fields: ['title', 'description'] },
  ],
  properties: {
    title: { title: 'Title', type: 'string' },
    description: { title: 'Description', type: 'string' },
    blocks: { title: 'Blocks', type: 'dict' },
    blocks_layout: { title: 'Blocks Layout', type: 'dict' },
  },
  required: ['title'],
};

// A type without the blocks behavior, such as File.
const mockSchemaWithoutBlocks = {
  ...mockSchema,
  title: 'File',
  properties: {
    title: mockSchema.properties.title,
    description: mockSchema.properties.description,
  },
};

const mockSource = {
  '@id': 'http://example.com/en/my-page',
  '@type': 'Document',
  UID: 'source-uid',
  title: 'My Page',
  description: 'A test page',
  language: { title: 'English', token: 'en' },
  blocks: {
    main: {
      '@type': 'plate',
      value: [
        { type: 'title', children: [{ text: 'My Page' }] },
        { type: 'p', children: [{ text: 'Hello world' }] },
        {
          type: 'unknown',
          '@type': 'teaser',
          id: 'abc123',
          href: [{ '@id': 'http://example.com/en/other' }],
          children: [{ text: '' }],
        },
      ],
    },
  },
  blocks_layout: { items: [] },
};

const mockTranslations = {
  '@id': 'http://example.com/en/my-page/@translations',
  items: [],
  root: { en: 'http://example.com/en', de: 'http://example.com/de' },
};

function makeContext(client: Record<string, unknown>) {
  const context = new RouterContextProvider();
  context.set(ploneClientContext, client as any);
  context.set(ploneContentContext, mockSource as any);
  return context;
}

function loaderArgs(context: RouterContextProvider, url: string) {
  const request = new Request(url);
  return {
    request,
    params: { '*': 'en/my-page' },
    context,
    pattern: '/@@translate/*',
    url: new URL(request.url),
  };
}

async function caughtStatus(promise: Promise<unknown>) {
  try {
    await promise;
    return null;
  } catch (error: any) {
    return error?.init?.status ?? error?.status ?? 'unknown';
  }
}

describe('Translate route', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    config.settings = {};
  });

  describe('loader', () => {
    it('returns the source and an initial with kept text and emptied data blocks', async () => {
      config.settings.apiPath = 'http://example.com';
      const context = makeContext({
        getType: vi.fn().mockResolvedValue({ data: mockSchema }),
        getBreadcrumbs: vi
          .fn()
          .mockResolvedValue({ data: { root: '/de', items: [] } }),
        getTranslation: vi.fn().mockResolvedValue({ data: mockTranslations }),
      });

      const result = await loader(
        loaderArgs(
          context,
          'http://example.com/@@translate/en/my-page?language=de',
        ) as any,
      );

      const { source, initial, targetLanguage } = (result as any).data;
      expect(targetLanguage).toBe('de');
      expect(source.title).toBe('My Page');
      expect(initial.title).toBe('');
      expect(initial['@type']).toBe('Document');

      const value = initial.blocks.main.value;
      expect(value[0].children[0].text).toBe('My Page');
      expect(value[1].children[0].text).toBe('Hello world');
      expect(value[2]).toEqual({
        type: 'unknown',
        '@type': 'teaser',
        id: 'abc123',
        children: [{ text: '' }],
      });
    });

    // A table without rows makes the editor fail, and the others lost their text.
    it('keeps the native nodes whole, and empties the Plone blocks in them', async () => {
      config.settings.apiPath = 'http://example.com';
      const text = (value: string) => ({
        type: 'p',
        children: [{ text: value }],
      });
      const table = {
        type: 'table',
        children: [
          { type: 'tr', children: [{ type: 'td', children: [text('Cell')] }] },
        ],
      };
      const code = {
        type: 'code_block',
        lang: 'css',
        children: [{ type: 'code_line', children: [{ text: 'a {}' }] }],
      };
      const callout = {
        type: 'callout',
        variant: 'info',
        children: [{ text: 'Note' }],
      };
      const grid = (teaser: object) => ({
        type: 'grid',
        headline: 'Visit',
        children: [
          { type: 'grid_column', size: 2, children: [text('Hours'), teaser] },
        ],
      });
      const teaser = {
        type: 'unknown',
        '@type': 'teaser',
        id: 'abc123',
        children: [{ text: '' }],
      };
      const context = makeContext({
        getType: vi.fn().mockResolvedValue({ data: mockSchema }),
        getBreadcrumbs: vi
          .fn()
          .mockResolvedValue({ data: { root: '/de', items: [] } }),
        getTranslation: vi.fn().mockResolvedValue({ data: mockTranslations }),
      });
      context.set(ploneContentContext, {
        ...mockSource,
        blocks: {
          main: {
            '@type': 'plate',
            value: [
              table,
              code,
              callout,
              grid({ ...teaser, title: 'Read more' }),
            ],
          },
        },
      } as any);

      const result = await loader(
        loaderArgs(
          context,
          'http://example.com/@@translate/en/my-page?language=de',
        ) as any,
      );

      expect((result as any).data.initial.blocks.main.value).toEqual([
        table,
        code,
        callout,
        grid(teaser),
      ]);
    });

    it('gives the initial no blocks fields when the type has none', async () => {
      config.settings.apiPath = 'http://example.com';
      const context = makeContext({
        getType: vi.fn().mockResolvedValue({ data: mockSchemaWithoutBlocks }),
        getBreadcrumbs: vi
          .fn()
          .mockResolvedValue({ data: { root: '/de', items: [] } }),
        getTranslation: vi.fn().mockResolvedValue({ data: mockTranslations }),
      });

      const result = await loader(
        loaderArgs(
          context,
          'http://example.com/@@translate/en/my-page?language=de',
        ) as any,
      );

      const { initial } = (result as any).data;
      expect(initial['@type']).toBe('Document');
      expect(initial).not.toHaveProperty('blocks');
      expect(initial).not.toHaveProperty('blocks_layout');
    });

    it('redirects to the edit route when the translation already exists', async () => {
      config.settings.apiPath = 'http://example.com';
      const context = makeContext({
        getType: vi.fn().mockResolvedValue({ data: mockSchema }),
        getBreadcrumbs: vi
          .fn()
          .mockResolvedValue({ data: { root: '/de', items: [] } }),
        getTranslation: vi.fn().mockResolvedValue({
          data: {
            ...mockTranslations,
            items: [
              { '@id': 'http://example.com/de/meine-seite', language: 'de' },
            ],
          },
        }),
      });

      try {
        await loader(
          loaderArgs(
            context,
            'http://example.com/@@translate/en/my-page?language=de',
          ) as any,
        );
        expect.unreachable('loader should redirect');
      } catch (response: any) {
        expect(response.status).toBe(302);
        expect(response.headers.get('Location')).toBe('/@@edit/de/meine-seite');
      }
    });

    it('rejects a missing target language', async () => {
      config.settings.apiPath = 'http://example.com';
      const context = makeContext({
        getType: vi.fn().mockResolvedValue({ data: mockSchema }),
        getBreadcrumbs: vi
          .fn()
          .mockResolvedValue({ data: { root: '/de', items: [] } }),
        getTranslation: vi.fn().mockResolvedValue({ data: mockTranslations }),
      });

      const status = await caughtStatus(
        loader(
          loaderArgs(
            context,
            'http://example.com/@@translate/en/my-page',
          ) as any,
        ) as Promise<unknown>,
      );
      expect(status).toBe(400);
    });

    it('rejects a target language without a language root', async () => {
      config.settings.apiPath = 'http://example.com';
      const context = makeContext({
        getType: vi.fn().mockResolvedValue({ data: mockSchema }),
        getBreadcrumbs: vi
          .fn()
          .mockResolvedValue({ data: { root: '/de', items: [] } }),
        getTranslation: vi.fn().mockResolvedValue({ data: mockTranslations }),
      });

      const status = await caughtStatus(
        loader(
          loaderArgs(
            context,
            'http://example.com/@@translate/en/my-page?language=fr',
          ) as any,
        ) as Promise<unknown>,
      );
      expect(status).toBe(400);
    });

    it.each(['en', '__proto__'])(
      'rejects the target language %s',
      async (language) => {
        config.settings.apiPath = 'http://example.com';
        const context = makeContext({
          getType: vi.fn().mockResolvedValue({ data: mockSchema }),
          getBreadcrumbs: vi
            .fn()
            .mockResolvedValue({ data: { root: '/de', items: [] } }),
          getTranslation: vi.fn().mockResolvedValue({ data: mockTranslations }),
        });

        const status = await caughtStatus(
          loader(
            loaderArgs(
              context,
              `http://example.com/@@translate/en/my-page?language=${language}`,
            ) as any,
          ) as Promise<unknown>,
        );
        expect(status).toBe(400);
      },
    );

    it('rejects untranslatable content', async () => {
      config.settings.apiPath = 'http://example.com';
      const context = makeContext({
        getType: vi.fn().mockResolvedValue({ data: mockSchema }),
        getBreadcrumbs: vi
          .fn()
          .mockResolvedValue({ data: { root: '/de', items: [] } }),
        getTranslation: vi.fn().mockRejectedValue({ status: 404 }),
      });

      const status = await caughtStatus(
        loader(
          loaderArgs(
            context,
            'http://example.com/@@translate/en/my-page?language=de',
          ) as any,
        ) as Promise<unknown>,
      );
      expect(status).toBe(400);
    });
  });

  describe('action', () => {
    function actionArgs(context: RouterContextProvider, body: unknown) {
      const request = new Request(
        'http://example.com/@@translate/en/my-page?language=de',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
      );
      return {
        request,
        params: { '*': 'en/my-page' },
        context,
        pattern: '/@@translate/*',
        url: new URL(request.url),
      };
    }

    it('creates the translation linked to the source in one request, and redirects', async () => {
      config.settings.apiPath = 'http://example.com';
      const createContent = vi
        .fn()
        .mockResolvedValue({ data: { '@id': 'http://example.com/de/titel' } });
      const linkTranslation = vi.fn();
      const context = makeContext({
        getTranslation: vi.fn().mockResolvedValue({ data: mockTranslations }),
        createContent,
        linkTranslation,
      });

      const result = await action(
        actionArgs(context, {
          title: 'Titel',
          '@id': '/should-be-stripped',
        }) as any,
      );

      expect(createContent).toHaveBeenCalledWith({
        path: '/de',
        data: expect.objectContaining({
          title: 'Titel',
          '@type': 'Document',
          language: 'de',
          translation_of: 'source-uid',
        }),
      });
      expect(createContent.mock.calls[0][0].data['@id']).toBeUndefined();
      expect(linkTranslation).not.toHaveBeenCalled();
      expect((result as Response).status).toBe(302);
      expect((result as Response).headers.get('Location')).toBe(
        '/@@edit/de/titel',
      );
    });

    it('returns a 409 without writing when the translation already exists', async () => {
      config.settings.apiPath = 'http://example.com';
      const createContent = vi.fn();
      const updateContent = vi.fn();
      const context = makeContext({
        getTranslation: vi.fn().mockResolvedValue({
          data: {
            ...mockTranslations,
            items: [
              { '@id': 'http://example.com/de/meine-seite', language: 'de' },
            ],
          },
        }),
        createContent,
        updateContent,
      });

      const result = (await action(
        actionArgs(context, { title: 'Titel' }) as any,
      )) as any;

      expect(createContent).not.toHaveBeenCalled();
      expect(updateContent).not.toHaveBeenCalled();
      expect(result.init?.status).toBe(409);
      expect(result.data.error).toEqual(expect.any(String));
    });

    it('returns a 409 when the backend reports a translation created meanwhile', async () => {
      config.settings.apiPath = 'http://example.com';
      const context = makeContext({
        getTranslation: vi.fn().mockResolvedValue({ data: mockTranslations }),
        createContent: vi.fn().mockRejectedValue({
          status: 503,
          data: { type: 'KeyError', message: "'Translation already exists'" },
        }),
      });

      const result = (await action(
        actionArgs(context, { title: 'Titel' }) as any,
      )) as any;

      expect(result.init?.status).toBe(409);
    });

    it('returns another refused write to the form, as a message', async () => {
      config.settings.apiPath = 'http://example.com';
      const context = makeContext({
        getTranslation: vi.fn().mockResolvedValue({ data: mockTranslations }),
        createContent: vi.fn().mockRejectedValue({
          status: 409,
          data: { type: 'Conflict', message: 'No pages here' },
        }),
      });

      const result = (await action(
        actionArgs(context, { title: 'Titel' }) as any,
      )) as any;

      expect(result.init?.status).toBe(409);
      expect(result.data).toEqual({ error: 'No pages here' });
    });

    it('returns the server validation errors to the form', async () => {
      config.settings.apiPath = 'http://example.com';
      const context = makeContext({
        getTranslation: vi.fn().mockResolvedValue({ data: mockTranslations }),
        createContent: vi.fn().mockRejectedValue({
          status: 400,
          data: {
            message: JSON.stringify([
              { field: 'title', message: 'Required input is missing.' },
            ]),
          },
        }),
      });

      const result = (await action(
        actionArgs(context, { title: '' }) as any,
      )) as any;

      expect(result.init?.status).toBe(400);
      expect(result.data.errors).toEqual({
        title: ['Required input is missing.'],
      });
    });

    it('rethrows other backend errors', async () => {
      config.settings.apiPath = 'http://example.com';
      const failure = { status: 500, data: { message: 'Boom' } };
      const context = makeContext({
        getTranslation: vi.fn().mockResolvedValue({ data: mockTranslations }),
        createContent: vi.fn().mockRejectedValue(failure),
      });

      await expect(
        action(actionArgs(context, { title: 'Titel' }) as any),
      ).rejects.toBe(failure);
    });

    it.each(['en', '__proto__'])(
      'rejects the target language %s without creating anything',
      async (language) => {
        config.settings.apiPath = 'http://example.com';
        const createContent = vi.fn();
        const context = makeContext({
          getTranslation: vi.fn().mockResolvedValue({ data: mockTranslations }),
          createContent,
        });
        const args = actionArgs(context, { title: 'Titel' });
        const request = new Request(
          `http://example.com/@@translate/en/my-page?language=${language}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: 'Titel' }),
          },
        );

        const status = await caughtStatus(
          action({ ...args, request, url: new URL(request.url) } as any),
        );

        expect(status).toBe(400);
        expect(createContent).not.toHaveBeenCalled();
      },
    );

    // Thrown, they would replace the form, and lose what it holds.
    it.each([401, 403])(
      'returns a %i of the translations to the form',
      async (status) => {
        const createContent = vi.fn();
        const context = makeContext({
          getTranslation: vi.fn().mockRejectedValue({ status }),
          createContent,
        });
        const result = await action(
          actionArgs(context, { title: 'Titel' }) as any,
        );

        expect((result as any).init.status).toBe(status);
        expect((result as any).data.error).toBeTruthy();
        expect(createContent).not.toHaveBeenCalled();
      },
    );
  });

  describe('form per content type', () => {
    // Testing Library is imported after `vi.resetModules()`, so its automatic
    // cleanup misses these renders.
    let unmount: (() => void) | undefined;
    afterEach(() => {
      unmount?.();
      unmount = undefined;
    });

    async function renderTranslate(type: string) {
      vi.resetModules();
      vi.doMock('@plone/react-router', () => ({
        requireAuthCookie: vi.fn().mockResolvedValue('fake-token'),
        hasOpenSession: vi.fn().mockResolvedValue(true),
      }));
      vi.doMock('react-router', async (importOriginal) => ({
        ...((await importOriginal()) as any),
        useLoaderData: () => ({
          source: { ...mockSource, '@type': type },
          schema: mockSchema,
          initial: {},
          targetLanguage: 'de',
          targetRoot: '/de',
          breadcrumbs: { root: '/de', items: [] },
        }),
      }));
      vi.doMock('../components/TranslateForm/TranslateForm', () => ({
        default: () => <div data-testid="default-form" />,
      }));

      const { default: registry } = await import('@plone/registry');
      registry.registerComponent({
        name: 'TranslateForm',
        dependencies: ['Event'],
        component: (props) => (
          <div data-testid="event-form">
            {props.source.title} {props.targetLanguage}
          </div>
        ),
      });

      const { render, screen } = await import('@testing-library/react');
      const { default: TranslateMocked } = await import('./translate');
      unmount = render(<TranslateMocked />).unmount;
      delete registry.components['TranslateForm|Event'];
      return screen;
    }

    it('renders the form registered for the type, with the loader data', async () => {
      const screen = await renderTranslate('Event');

      expect(screen.getByTestId('event-form').textContent).toBe('My Page de');
      expect(screen.queryByTestId('default-form')).not.toBeInTheDocument();
    });

    it('renders the default form for a type without one', async () => {
      const screen = await renderTranslate('Document');

      expect(screen.getByTestId('default-form')).toBeInTheDocument();
      expect(screen.queryByTestId('event-form')).not.toBeInTheDocument();
    });
  });
});
