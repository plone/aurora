import { expect, describe, it, vi, afterEach } from 'vitest';
import config from '@plone/registry';
import { loader, action } from './edit';
import { RouterContextProvider } from 'react-router';
import { hasOpenSession } from '@plone/react-router';
import {
  ploneClientContext,
  ploneContentContext,
  ploneUserContext,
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

const mockContent = {
  '@id': 'http://example.com/++api++/my-page',
  '@type': 'Document',
  title: 'My Page',
  description: 'A test page',
  '@components': {
    breadcrumbs: {
      root: '',
      items: [{ '@id': '/my-page', title: 'My Page' }],
    },
    actions: { object: [{ id: 'edit' }] },
  },
  blocks: {},
  blocks_layout: { items: [] },
};

describe('Edit route', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    config.settings = {};
  });

  describe('loader', () => {
    it('should call getType with the content @type', async () => {
      const getTypeMock = vi.fn().mockResolvedValue({ data: mockSchema });
      config.settings.apiPath = 'http://example.com';
      const context = new RouterContextProvider();
      context.set(ploneClientContext, { getType: getTypeMock } as any);
      context.set(ploneContentContext, mockContent as any);

      const request = new Request('http://example.com/my-page/edit');

      await loader({
        request,
        params: { '*': 'my-page' },
        context,
        pattern: '/my-page/edit',
        url: new URL(request.url),
      });

      expect(getTypeMock).toHaveBeenCalledWith({ type: 'Document' });
    });

    it('should return content and schema from loader data', async () => {
      const getTypeMock = vi.fn().mockResolvedValue({ data: mockSchema });
      config.settings.apiPath = 'http://example.com';
      const context = new RouterContextProvider();
      context.set(ploneClientContext, { getType: getTypeMock } as any);
      context.set(ploneContentContext, mockContent as any);

      const request = new Request('http://example.com/my-page/edit');

      const result = await loader({
        request,
        params: { '*': 'my-page' },
        context,
        pattern: '/my-page/edit',
        url: new URL(request.url),
      });

      const resultData = (result as any).data;
      expect(resultData.schema).toEqual(mockSchema);
      // flattenToAppURL strips the API path prefix from @id
      expect(resultData.content['@id']).toBe('/++api++/my-page');
      expect(resultData.content.title).toBe('My Page');
    });

    describe('initial blocks', () => {
      const initialBlocks = [
        { type: 'title', children: [{ text: '' }] },
        { type: 'p', children: [{ text: 'My default text' }] },
      ];

      const loadWith = async (
        content: Record<string, unknown>,
        schema: object = mockSchema,
      ) => {
        const context = new RouterContextProvider();
        context.set(ploneClientContext, {
          getType: vi.fn().mockResolvedValue({ data: schema }),
        } as any);
        context.set(ploneContentContext, content as any);
        const request = new Request('http://example.com/my-page/edit');
        const result = await loader({
          request,
          params: { '*': 'my-page' },
          context,
          pattern: '/my-page/edit',
          url: new URL(request.url),
        });
        return (result as any).data;
      };

      afterEach(() => {
        config.blocks.initialBlocks = {};
      });

      it('gives an item without a document the configured blocks', async () => {
        config.settings.apiPath = 'http://example.com';
        config.blocks.initialBlocks = { Document: initialBlocks };

        const resultData = await loadWith(mockContent);

        expect(resultData.initialBlocks).toEqual([
          { type: 'title', children: [{ text: 'My Page' }] },
          { type: 'p', children: [{ text: 'My default text' }] },
        ]);
      });

      it('gives none to an item that has a document', async () => {
        config.settings.apiPath = 'http://example.com';
        config.blocks.initialBlocks = { Document: initialBlocks };

        const resultData = await loadWith({
          ...mockContent,
          blocks: {
            main: {
              '@type': 'plate',
              value: [{ type: 'p', children: [{ text: 'Saved' }] }],
            },
          },
        });

        expect(resultData.initialBlocks).toBeUndefined();
      });

      it('gives none to an item of a type without blocks', async () => {
        config.settings.apiPath = 'http://example.com';
        config.blocks.initialBlocks = {
          File: [{ type: 'p', children: [{ text: 'Ignored' }] }],
        };
        const file: Record<string, unknown> = {
          ...mockContent,
          '@type': 'File',
        };
        delete file.blocks;
        delete file.blocks_layout;

        const resultData = await loadWith(file, mockSchemaWithoutBlocks);

        expect(resultData.initialBlocks).toBeUndefined();
        expect(resultData.content.blocks).toBeUndefined();
      });
    });
  });

  describe('loader permissions', () => {
    it('refuses the view without the edit action', async () => {
      const getTypeMock = vi.fn().mockResolvedValue({ data: mockSchema });
      const context = new RouterContextProvider();
      context.set(ploneClientContext, { getType: getTypeMock } as any);
      context.set(ploneContentContext, {
        ...mockContent,
        '@components': {
          ...mockContent['@components'],
          actions: { object: [{ id: 'view' }] },
        },
      } as any);

      const request = new Request('http://example.com/@@edit/my-page');

      await expect(
        loader({
          request,
          params: { '*': 'my-page' },
          context,
          pattern: '/@@edit/*',
          url: new URL(request.url),
        }),
      ).rejects.toMatchObject({ init: { status: 401 } });
      expect(getTypeMock).not.toHaveBeenCalled();
    });
  });

  describe('action', () => {
    it('should call updateContent with the correct path and body', async () => {
      const updateContentMock = vi.fn().mockResolvedValue({});
      config.settings.apiPath = 'http://example.com';
      const context = new RouterContextProvider();
      context.set(ploneContentContext, mockContent as any);
      context.set(ploneClientContext, {
        updateContent: updateContentMock,
      } as any);

      const body = { title: 'Updated Title' };
      const request = new Request('http://example.com/my-page/edit', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      await action({
        request,
        params: { '*': 'my-page' },
        context,
        pattern: '/my-page/edit',
        url: new URL(request.url),
      });

      expect(updateContentMock).toHaveBeenCalledWith({
        path: '/my-page',
        data: body,
      });
    });

    it('returns the validation errors of the server to the form', async () => {
      const updateContentMock = vi.fn().mockRejectedValue({
        status: 400,
        data: {
          type: 'BadRequest',
          message:
            "[{'field': 'title', 'message': 'Required input is missing.', 'error': 'ValidationError'}]",
        },
      });
      config.settings.apiPath = 'http://example.com';
      const context = new RouterContextProvider();
      context.set(ploneContentContext, mockContent as any);
      context.set(ploneClientContext, {
        updateContent: updateContentMock,
      } as any);

      const request = new Request('http://example.com/my-page/edit', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: '' }),
      });

      const result: any = await action({
        request,
        params: { '*': 'my-page' },
        context,
        pattern: '/my-page/edit',
        url: new URL(request.url),
      });

      expect(result.init.status).toBe(400);
      expect(result.data).toEqual({
        errors: { title: ['Required input is missing.'] },
      });
    });

    it('returns a refused write to the form, as a message', async () => {
      config.settings.apiPath = 'http://example.com';
      const context = new RouterContextProvider();
      context.set(ploneContentContext, mockContent as any);
      context.set(ploneClientContext, {
        updateContent: vi.fn().mockRejectedValue({
          status: 409,
          data: { type: 'Conflict', message: 'The page was changed meanwhile' },
        }),
      } as any);

      const request = new Request('http://example.com/my-page/edit', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'New title' }),
      });

      const result: any = await action({
        request,
        params: { '*': 'my-page' },
        context,
        pattern: '/my-page/edit',
        url: new URL(request.url),
      });

      expect(result.init.status).toBe(409);
      expect(result.data).toEqual({ error: 'The page was changed meanwhile' });
    });

    it('tells the form that the session is over, instead of leaving it', async () => {
      vi.mocked(hasOpenSession).mockResolvedValueOnce(false);
      const updateContent = vi.fn();
      const context = new RouterContextProvider();
      context.set(ploneClientContext, { updateContent } as any);

      const request = new Request('http://example.com/my-page/edit', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'New title' }),
      });

      const result: any = await action({
        request,
        params: { '*': 'my-page' },
        context,
        pattern: '/my-page/edit',
        url: new URL(request.url),
      });

      expect(result.init.status).toBe(401);
      expect(result.data).toEqual({ sessionEnded: true });
      expect(updateContent).not.toHaveBeenCalled();
    });

    it.each([401, 403])(
      'returns a write that is not allowed (%i) to the form, as a message',
      async (status) => {
        const context = new RouterContextProvider();
        context.set(ploneClientContext, {
          updateContent: vi.fn().mockRejectedValue({
            status,
            data: { type: 'Unauthorized', message: 'You are not authorized' },
          }),
        } as any);

        const request = new Request('http://example.com/my-page/edit', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: 'New title' }),
        });

        const result: any = await action({
          request,
          params: { '*': 'my-page' },
          context,
          pattern: '/my-page/edit',
          url: new URL(request.url),
        });

        expect(result.init.status).toBe(status);
        expect(result.data).toEqual({ error: 'You are not authorized' });
      },
    );

    describe('with a locked item', () => {
      const save = (creator: string, updateContent: () => Promise<unknown>) => {
        const context = new RouterContextProvider();
        context.set(ploneClientContext, { updateContent } as any);
        context.set(ploneUserContext, { id: 'jane' } as any);
        context.set(ploneContentContext, {
          ...mockContent,
          lock: { locked: true, stealable: true, creator, token: 'abc' },
        } as any);
        const request = new Request('http://example.com/my-page/edit', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: 'Updated' }),
        });
        return action({
          request,
          params: { '*': 'my-page' },
          context,
          pattern: '/my-page/edit',
          url: new URL(request.url),
        }) as any;
      };

      it("sends the token of the user's own lock", async () => {
        const updateContent = vi.fn().mockResolvedValue({});
        await save('jane', updateContent);
        expect(updateContent).toHaveBeenCalledWith(
          expect.objectContaining({ locktoken: 'abc' }),
        );
      });

      it('tells the form that someone else has the lock', async () => {
        const updateContent = vi.fn().mockRejectedValue({
          status: 403,
          data: {
            error: { type: 'Forbidden', message: 'Resource is locked.' },
          },
        });
        const result = await save('john', updateContent);
        // Another user's token would get around the lock.
        expect(updateContent).toHaveBeenCalledWith(
          expect.objectContaining({ locktoken: undefined }),
        );
        expect(result.init.status).toBe(423);
        expect(result.data).toEqual({ locked: true });
      });
    });

    describe('with the original values of the fields', () => {
      const save = async (current: object, getHistory = vi.fn()) => {
        const updateContent = vi.fn().mockResolvedValue({});
        const context = new RouterContextProvider();
        context.set(ploneClientContext, { updateContent, getHistory } as any);
        context.set(ploneUserContext, { id: 'john' } as any);
        context.set(ploneContentContext, {
          ...mockContent,
          modified: '2027-01-01T10:05:00+00:00',
          ...current,
        } as any);
        const request = new Request('http://example.com/my-page/edit', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: 'Updated',
            '@original': {
              title: 'My Page',
              modified: '2027-01-01T10:00:00+00:00',
            },
          }),
        });
        const result: any = await action({
          request,
          params: { '*': 'my-page' },
          context,
          pattern: '/my-page/edit',
          url: new URL(request.url),
        });
        return { result, updateContent };
      };

      it('saves nothing when someone else changed them, and says who', async () => {
        const version = (number: number, time: string, fullname: string) => ({
          version: number,
          time,
          actor: { fullname },
        });
        const getHistory = vi.fn().mockResolvedValue({
          data: [
            version(4, '2027-01-01T10:05:00+00:00', 'Jane Doe'),
            version(3, '2027-01-01T10:04:00+00:00', 'Jane Doe'),
            { type: 'workflow', time: '2027-01-01T10:02:00+00:00' },
            version(2, '2027-01-01T10:00:00+00:00', 'John'),
          ],
        });
        const { result, updateContent } = await save(
          { title: 'From Jane' },
          getHistory,
        );

        expect(updateContent).not.toHaveBeenCalled();
        expect(result.init.status).toBe(409);
        expect(result.data).toEqual({
          changed: {
            name: 'Jane Doe',
            date: '2027-01-01T10:05:00+00:00',
            changesPath: '/@@diff/my-page?base=2&compare=4',
          },
        });
      });

      it('warns without a history too', async () => {
        const { result } = await save(
          { title: 'From Jane' },
          vi.fn().mockRejectedValue({ status: 404 }),
        );
        expect(result.data).toEqual({ changed: {} });
      });

      it('saves only the changes when the fields are the same', async () => {
        const { updateContent } = await save({ description: 'From Jane' });
        expect(updateContent).toHaveBeenCalledWith(
          expect.objectContaining({ data: { title: 'Updated' } }),
        );
      });

      it('leaves an item that someone else has locked to Plone', async () => {
        const { updateContent } = await save({
          title: 'From Jane',
          lock: { locked: true, creator: 'jane', token: 'abc' },
        });
        expect(updateContent).toHaveBeenCalled();
      });
    });

    it('rethrows other errors', async () => {
      const failure = { status: 500, data: { message: 'Boom' } };
      config.settings.apiPath = 'http://example.com';
      const context = new RouterContextProvider();
      context.set(ploneContentContext, mockContent as any);
      context.set(ploneClientContext, {
        updateContent: vi.fn().mockRejectedValue(failure),
      } as any);

      const request = new Request('http://example.com/my-page/edit', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });

      await expect(
        action({
          request,
          params: { '*': 'my-page' },
          context,
          pattern: '/my-page/edit',
          url: new URL(request.url),
        }),
      ).rejects.toBe(failure);
    });

    it('should redirect back to the same path', async () => {
      const updateContentMock = vi.fn().mockResolvedValue({});
      config.settings.apiPath = 'http://example.com';
      const context = new RouterContextProvider();
      context.set(ploneContentContext, mockContent as any);
      context.set(ploneClientContext, {
        updateContent: updateContentMock,
      } as any);

      const request = new Request('http://example.com/my-page/edit', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Updated' }),
      });

      const result = await action({
        request,
        params: { '*': 'my-page' },
        context,
        pattern: '/my-page/edit',
        url: new URL(request.url),
      });

      expect((result as Response).status).toBe(302);
      expect((result as Response).headers.get('Location')).toBe('/my-page');
    });

    it('should handle root path', async () => {
      const updateContentMock = vi.fn().mockResolvedValue({});
      config.settings.apiPath = 'http://example.com';
      const context = new RouterContextProvider();
      context.set(ploneContentContext, mockContent as any);
      context.set(ploneClientContext, {
        updateContent: updateContentMock,
      } as any);

      const request = new Request('http://example.com/edit', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Updated' }),
      });

      const result = await action({
        request,
        params: {},
        context,
        pattern: '/edit',
        url: new URL(request.url),
      });

      expect((result as Response).status).toBe(302);
      expect((result as Response).headers.get('Location')).toBe('/');
    });
  });

  describe('Edit component', () => {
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
            content: mockContent,
            schema: mockSchema,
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
      const { default: EditMocked } = await import('./edit');

      render(<EditMocked />);

      const form = screen.getByTestId('content-form');
      expect(form).toHaveAttribute('data-submit-method', 'patch');
      expect(form).toHaveAttribute('data-content-type', 'Document');
      expect(form).toHaveAttribute('data-content-title', 'My Page');
      expect(form.textContent).toContain('My Page');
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

    async function renderEdit(type: string) {
      vi.resetModules();
      vi.doMock('@plone/react-router', () => ({
        requireAuthCookie: vi.fn().mockResolvedValue('fake-token'),
        hasOpenSession: vi.fn().mockResolvedValue(true),
      }));
      vi.doMock('react-router', async (importOriginal) => ({
        ...((await importOriginal()) as any),
        useLoaderData: () => ({
          content: { ...mockContent, '@type': type },
          schema: mockSchema,
        }),
      }));
      vi.doMock('../components/EditForm/EditForm', () => ({
        default: () => <div data-testid="default-form" />,
      }));

      const { default: registry } = await import('@plone/registry');
      registry.registerComponent({
        name: 'EditForm',
        dependencies: ['Event'],
        component: (props) => (
          <div data-testid="event-form">{props.content.title}</div>
        ),
      });

      const { render, screen } = await import('@testing-library/react');
      const { default: EditMocked } = await import('./edit');
      unmount = render(<EditMocked />).unmount;
      delete registry.components['EditForm|Event'];
      return screen;
    }

    it('renders the form registered for the type, with the loader data', async () => {
      const screen = await renderEdit('Event');

      expect(screen.getByTestId('event-form').textContent).toBe('My Page');
      expect(screen.queryByTestId('default-form')).not.toBeInTheDocument();
    });

    it('renders the default form for a type without one', async () => {
      const screen = await renderEdit('Document');

      expect(screen.getByTestId('default-form')).toBeInTheDocument();
      expect(screen.queryByTestId('event-form')).not.toBeInTheDocument();
    });
  });
});
