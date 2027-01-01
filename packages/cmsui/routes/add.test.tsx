import { expect, describe, it, vi, afterEach } from 'vitest';
import config from '@plone/registry';
import { loader, action } from './add';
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

describe('Add route', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    config.settings = {};
  });

  describe('loader', () => {
    it('should call getType with the type query parameter', async () => {
      const getTypeMock = vi.fn().mockResolvedValue({ data: mockSchema });
      config.settings.apiPath = 'http://example.com';
      const context = new RouterContextProvider();
      context.set(ploneClientContext, { getType: getTypeMock } as any);
      context.set(ploneContentContext, {} as any);

      const request = new Request(
        'http://example.com/@@add/my-folder/?type=Document',
      );

      await loader({
        request,
        params: { '*': 'my-folder' },
        context,
        pattern: '/my-folder/add',
        url: new URL(request.url),
      });

      expect(getTypeMock).toHaveBeenCalledWith({ type: 'Document' });
    });

    it('should return schema, type and path from loader data', async () => {
      const getTypeMock = vi.fn().mockResolvedValue({ data: mockSchema });
      config.settings.apiPath = 'http://example.com';
      const context = new RouterContextProvider();
      context.set(ploneClientContext, { getType: getTypeMock } as any);
      context.set(ploneContentContext, {} as any);

      const request = new Request(
        'http://example.com/@@add/my-folder/?type=Document',
      );

      const result = await loader({
        request,
        params: { '*': 'my-folder' },
        context,
        pattern: '/my-folder/add',
        url: new URL(request.url),
      });

      expect((result as any).data).toEqual({
        schema: mockSchema,
        type: 'Document',
        path: '/my-folder',
      });
    });

    it('should throw redirect when type query param is missing', async () => {
      config.settings.apiPath = 'http://example.com';
      const context = new RouterContextProvider();
      context.set(ploneClientContext, {} as any);
      context.set(ploneContentContext, {} as any);

      const request = new Request('http://example.com/my-folder/add');

      await expect(
        loader({
          request,
          params: { '*': 'my-folder' },
          context,
          pattern: '/my-folder/add',
          url: new URL(request.url),
        }),
      ).rejects.toEqual(
        expect.objectContaining({
          status: 302,
          headers: expect.objectContaining(
            new Headers({ Location: '/my-folder' }),
          ),
        }),
      );
    });

    it('should derive path from empty params as root', async () => {
      const getTypeMock = vi.fn().mockResolvedValue({ data: mockSchema });
      config.settings.apiPath = 'http://example.com';
      const context = new RouterContextProvider();
      context.set(ploneClientContext, { getType: getTypeMock } as any);
      context.set(ploneContentContext, {} as any);

      const request = new Request('http://example.com/@@add?type=Document');

      // Should not throw; loader succeeds with empty params
      const result = await loader({
        request,
        params: {},
        context,
        pattern: '/add',
        url: new URL(request.url),
      });

      expect((result as any).data.type).toBe('Document');
    });

    it('returns the configured initial blocks of the type', async () => {
      const initialBlocks = [
        { type: 'title', children: [{ text: '' }] },
        { type: 'p', children: [{ text: 'My default text' }] },
      ];
      config.blocks.initialBlocks = { Document: initialBlocks };
      config.settings.apiPath = 'http://example.com';
      const context = new RouterContextProvider();
      context.set(ploneClientContext, {
        getType: vi.fn().mockResolvedValue({ data: mockSchema }),
      } as any);
      context.set(ploneContentContext, {} as any);

      const request = new Request('http://example.com/@@add?type=Document');

      try {
        const result = await loader({
          request,
          params: {},
          context,
          pattern: '/add',
          url: new URL(request.url),
        });

        expect((result as any).data.initialBlocks).toEqual(initialBlocks);
      } finally {
        config.blocks.initialBlocks = {};
      }
    });

    it('returns no initial blocks for a type without blocks', async () => {
      config.blocks.initialBlocks = {
        File: [{ type: 'p', children: [{ text: 'Ignored' }] }],
      };
      config.settings.apiPath = 'http://example.com';
      const context = new RouterContextProvider();
      context.set(ploneClientContext, {
        getType: vi.fn().mockResolvedValue({ data: mockSchemaWithoutBlocks }),
      } as any);
      context.set(ploneContentContext, {} as any);

      const request = new Request('http://example.com/@@add?type=File');

      try {
        const result = await loader({
          request,
          params: {},
          context,
          pattern: '/add',
          url: new URL(request.url),
        });

        expect((result as any).data.initialBlocks).toBeUndefined();
      } finally {
        config.blocks.initialBlocks = {};
      }
    });
  });

  describe('action', () => {
    it('should call createContent with the correct path and body', async () => {
      const createContentMock = vi.fn().mockResolvedValue({
        data: { id: 'new-page' },
      });
      config.settings.apiPath = 'http://example.com';
      const context = new RouterContextProvider();
      context.set(ploneClientContext, {
        createContent: createContentMock,
      } as any);

      const body = { '@type': 'Document', title: 'New Page' };
      const request = new Request('http://example.com/my-folder/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      await action({
        request,
        params: { '*': 'my-folder' },
        context,
        pattern: '/my-folder/add',
        url: new URL(request.url),
      });

      expect(createContentMock).toHaveBeenCalledWith({
        path: '/my-folder',
        data: body,
      });
    });

    it('should redirect to the new content URL for non-root path', async () => {
      const createContentMock = vi.fn().mockResolvedValue({
        data: { id: 'new-page' },
      });
      config.settings.apiPath = 'http://example.com';
      const context = new RouterContextProvider();
      context.set(ploneClientContext, {
        createContent: createContentMock,
      } as any);

      const request = new Request('http://example.com/my-folder/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ '@type': 'Document', title: 'New Page' }),
      });

      const result = await action({
        request,
        params: { '*': 'my-folder' },
        context,
        pattern: '/my-folder/add',
        url: new URL(request.url),
      });

      expect((result as Response).status).toBe(302);
      expect((result as Response).headers.get('Location')).toBe(
        '/my-folder/new-page',
      );
    });

    it('should redirect correctly for root path', async () => {
      const createContentMock = vi.fn().mockResolvedValue({
        data: { id: 'new-page' },
      });
      config.settings.apiPath = 'http://example.com';
      const context = new RouterContextProvider();
      context.set(ploneClientContext, {
        createContent: createContentMock,
      } as any);

      const request = new Request('http://example.com/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ '@type': 'Document', title: 'New Page' }),
      });

      const result = await action({
        request,
        params: {},
        context,
        pattern: '/add',
        url: new URL(request.url),
      });

      expect((result as Response).status).toBe(302);
      expect((result as Response).headers.get('Location')).toBe('/new-page');
    });

    function postAdd(createContent: ReturnType<typeof vi.fn>) {
      config.settings.apiPath = 'http://example.com';
      const context = new RouterContextProvider();
      context.set(ploneClientContext, { createContent } as any);

      const request = new Request('http://example.com/my-folder/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ '@type': 'Document', title: 'New Page' }),
      });

      return action({
        request,
        params: { '*': 'my-folder' },
        context,
        pattern: '/my-folder/add',
        url: new URL(request.url),
      });
    }

    it('returns a refused write to the form, as a message', async () => {
      const result: any = await postAdd(
        vi.fn().mockRejectedValue({
          status: 409,
          data: { type: 'Conflict', message: 'No pages here' },
        }),
      );

      expect(result.init.status).toBe(409);
      expect(result.data).toEqual({ error: 'No pages here' });
    });

    it('rethrows other errors', async () => {
      const failure = { status: 500, data: { message: 'Boom' } };

      await expect(postAdd(vi.fn().mockRejectedValue(failure))).rejects.toBe(
        failure,
      );
    });
  });

  describe('Add component', () => {
    it('should render ContentForm with correct props', async () => {
      // Reset module registry so doMock takes effect on fresh imports
      vi.resetModules();

      vi.doMock('@plone/react-router', () => ({
        requireAuthCookie: vi.fn().mockResolvedValue('fake-token'),
        hasOpenSession: vi.fn().mockResolvedValue(true),
      }));

      vi.doMock('react-router', async (importOriginal) => {
        const actual = (await importOriginal()) as any;
        return {
          ...actual,
          useLoaderData: () => ({
            schema: mockSchema,
            type: 'Document',
          }),
        };
      });

      vi.doMock('../components/ContentForm/ContentForm', () => ({
        default: (props: any) => (
          <div
            data-testid="content-form"
            data-submit-method={props.submitMethod}
            data-content-type={props.content['@type']}
            data-content-title={props.content.title}
          >
            {props.breadcrumbs.at(-1)?.title}
          </div>
        ),
      }));

      // Dynamic imports to pick up the mocks
      const { render, screen } = await import('@testing-library/react');
      const { default: AddMocked } = await import('./add');
      const { MemoryRouter } = await import('react-router');

      render(
        <MemoryRouter initialEntries={['/folder/@@add?type=Document']}>
          <AddMocked />
        </MemoryRouter>,
      );

      const form = screen.getByTestId('content-form');
      expect(form).toHaveAttribute('data-submit-method', 'post');
      expect(form).toHaveAttribute('data-content-type', 'Document');
      expect(form).toHaveAttribute('data-content-title', '');
      // The trail ends with the new item.
      expect(form.textContent).toContain('cmsui.editor.newItem');
    });
  });

  describe('form per content type', () => {
    // Testing Library is imported after `vi.resetModules()`, so its automatic
    // cleanup misses these renders.
    let unmount: (() => void) | undefined;
    afterEach(() => {
      unmount?.();
      unmount = undefined;
    });

    async function renderAdd(type: string) {
      vi.resetModules();
      vi.doMock('@plone/react-router', () => ({
        requireAuthCookie: vi.fn().mockResolvedValue('fake-token'),
        hasOpenSession: vi.fn().mockResolvedValue(true),
      }));
      vi.doMock('react-router', async (importOriginal) => ({
        ...((await importOriginal()) as any),
        useLoaderData: () => ({ schema: mockSchema, type, path: '/folder' }),
      }));
      vi.doMock('../components/AddForm/AddForm', () => ({
        default: () => <div data-testid="default-form" />,
      }));

      const { default: registry } = await import('@plone/registry');
      registry.registerComponent({
        name: 'AddForm',
        dependencies: ['Event'],
        component: (props) => (
          <div data-testid="event-form">
            {props.type} {props.path}
          </div>
        ),
      });

      const { render, screen } = await import('@testing-library/react');
      const { default: AddMocked } = await import('./add');
      unmount = render(<AddMocked />).unmount;
      delete registry.components['AddForm|Event'];
      return screen;
    }

    it('renders the form registered for the type, with the loader data', async () => {
      const screen = await renderAdd('Event');

      expect(screen.getByTestId('event-form').textContent).toBe(
        'Event /folder',
      );
      expect(screen.queryByTestId('default-form')).not.toBeInTheDocument();
    });

    it('renders the default form for a type without one', async () => {
      const screen = await renderAdd('Document');

      expect(screen.getByTestId('default-form')).toBeInTheDocument();
      expect(screen.queryByTestId('event-form')).not.toBeInTheDocument();
    });
  });
});
