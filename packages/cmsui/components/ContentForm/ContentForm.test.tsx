import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { atom } from 'jotai';
import type { ReactNode } from 'react';
import { useFormContext } from '@plone/helpers';
import config from '@plone/registry';
import ContentForm from './ContentForm';

const fetcher = vi.hoisted(() => ({
  state: 'idle',
  data: undefined as unknown,
  submit: vi.fn(),
}));

// The form of the rendered editor, to change it as its fields would.
const editor = vi.hoisted(() => ({
  form: undefined as
    ReturnType<typeof useFormContext<Record<string, unknown>>> | undefined,
}));

vi.mock('react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router')>()),
  useFetcher: () => fetcher,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@plone/layout/components/Pluggable', () => ({
  Plug: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('@plone/icons/svg/checkbox.svg?react', () => ({ default: () => null }));
vi.mock('@plone/icons/svg/close.svg?react', () => ({ default: () => null }));
vi.mock('@plone/icons/svg/settings.svg?react', () => ({ default: () => null }));
vi.mock('@plone/icons/svg/properties.svg?react', () => ({
  default: () => null,
}));
vi.mock('@plone/icons/svg/thumbnails.svg?react', () => ({
  default: () => null,
}));
vi.mock('@plone/icons/svg/chevron-right.svg?react', () => ({
  default: () => null,
}));

// Its button changes the title, as the title block does.
vi.mock('../BlockEditor/BlocksEditor', () => ({
  default: function BlocksEditor() {
    const form = useFormContext();
    editor.form = form;
    return (
      <div data-testid="blocks-editor">
        <button onClick={() => form.setFieldValue('title', 'New title')}>
          Change title
        </button>
      </div>
    );
  },
}));

vi.mock('../Sidebar/Sidebar', () => ({
  default: () => null,
  sidebarAtom: atom(false),
  useToggleSidebar: () => () => {},
}));

// Renders the schema it receives, to check what reaches the fields.
vi.mock('../Form/SchemaFieldsets', () => ({
  default: ({
    schema,
  }: {
    schema: { fieldsets: Array<{ id: string }>; properties: object };
  }) => (
    <>
      <pre data-testid="fieldsets">
        {JSON.stringify(schema.fieldsets.map((fieldset) => fieldset.id))}
      </pre>
      <pre data-testid="fields">{JSON.stringify(schema.properties)}</pre>
    </>
  ),
}));

const schema = {
  title: 'Page',
  fieldsets: [{ id: 'default', title: 'Default', fields: ['title'] }],
  properties: {
    title: { title: 'Title', type: 'string' },
    description: { title: 'Description', type: 'string' },
    blocks: { title: 'Blocks', type: 'dict' },
    blocks_layout: { title: 'Blocks Layout', type: 'dict' },
  },
  required: [],
} as any;

// A type without the blocks behavior, such as File.
const schemaWithoutBlocks = {
  ...schema,
  title: 'File',
  properties: {
    title: schema.properties.title,
    description: schema.properties.description,
  },
} as any;

const content = { '@id': '/en/page', '@type': 'Document', title: 'Page' };

function renderForm(props: Record<string, unknown> = {}) {
  return render(
    <ContentForm
      content={content as any}
      path="/en/page"
      schema={schema}
      breadcrumbs={[
        { '@id': '/', title: 'Home' },
        { '@id': '/en/page', title: 'Page' },
      ]}
      submitMethod="patch"
      {...props}
    />,
  );
}

const showContentTab = () =>
  fireEvent.click(
    screen.getByRole('tab', { name: 'cmsui.blocksEditor.contentTab' }),
  );

describe('ContentForm', () => {
  const showToast = vi.fn();

  beforeEach(() => {
    fetcher.data = undefined;
    config.registerUtility({ name: 'show', type: 'toast', method: showToast });
  });

  afterEach(() => {
    showToast.mockReset();
    fetcher.submit.mockReset();
  });

  it('renders the aside panels next to the form', () => {
    renderForm({
      asidePanels: {
        header: <p>Source header</p>,
        blocks: <p>Source blocks</p>,
        content: <p>Source fields</p>,
      },
    });

    expect(screen.getByText('Source header')).toBeInTheDocument();
    expect(screen.getByText('Source blocks')).toBeInTheDocument();
    // The breadcrumbs end with the edited item.
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();

    showContentTab();
    expect(screen.getByText('Source fields')).toBeInTheDocument();
    // The Metadata view's heading is the title being edited.
    expect(screen.getByRole('heading', { name: 'Page' })).toBeVisible();
  });

  it('gives the aside the fieldset that the form shows', () => {
    renderForm({
      asidePanels: { content: (fieldset: string) => <p>Aside {fieldset}</p> },
    });
    showContentTab();

    expect(screen.getByText('Aside default')).toBeInTheDocument();
  });

  it('passes the field placeholders to the fields through the schema', () => {
    renderForm({ fieldPlaceholders: { title: 'My Page' } });
    showContentTab();

    const properties = JSON.parse(screen.getByTestId('fields').textContent!);
    expect(properties.title.placeholder).toBe('My Page');
    expect(properties.description.placeholder).toBeUndefined();
  });

  it('leaves out the blocks fields and their Layout fieldset', () => {
    renderForm({
      schema: {
        ...schema,
        fieldsets: [
          ...schema.fieldsets,
          {
            id: 'layout',
            title: 'Layout',
            fields: ['blocks', 'blocks_layout'],
          },
        ],
        properties: {
          ...schema.properties,
          blocks: { title: 'Blocks', widget: 'json' },
          blocks_layout: { title: 'Blocks Layout', widget: 'json' },
        },
      },
    });
    showContentTab();

    expect(JSON.parse(screen.getByTestId('fieldsets').textContent!)).toEqual([
      'default',
    ]);
    const properties = JSON.parse(screen.getByTestId('fields').textContent!);
    expect(properties).not.toHaveProperty('blocks');
    expect(properties).not.toHaveProperty('blocks_layout');
  });

  it('cancels to the content, or to cancelHref when given', () => {
    const { unmount } = renderForm();
    expect(screen.getByLabelText('cmsui.cancel')).toHaveAttribute(
      'href',
      '/en/page',
    );
    unmount();

    renderForm({ content: { '@type': 'Document' }, cancelHref: '/en/source' });
    expect(screen.getByLabelText('cmsui.cancel')).toHaveAttribute(
      'href',
      '/en/source',
    );
  });

  it('starts on the blocks editor when the type has blocks', () => {
    renderForm();

    expect(screen.getByTestId('blocks-editor')).toBeInTheDocument();
    expect(
      screen.getByRole('tab', { name: 'cmsui.blocksEditor.blocksTab' }),
    ).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByLabelText('cmsui.toolbar.settings')).toBeInTheDocument();
  });

  it('shows only the fields when the type has no blocks', () => {
    renderForm({
      content: { '@id': '/en/file', '@type': 'File', title: 'File' },
      schema: schemaWithoutBlocks,
      asidePanels: { content: <p>Source fields</p> },
    });

    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.queryByTestId('blocks-editor')).not.toBeInTheDocument();
    expect(screen.getByTestId('fields')).toBeVisible();
    expect(screen.getByText('Source fields')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'File' })).toBeVisible();
    // No block, so no block settings to show.
    expect(
      screen.queryByLabelText('cmsui.toolbar.settings'),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText('cmsui.save')).toBeInTheDocument();
  });

  it.each([
    ['patch', 'only the changed fields', { title: 'New title' }],
    ['post', 'all the fields', { ...content, title: 'New title' }],
  ])('submits with %s %s', async (submitMethod, _, expected) => {
    renderForm({ submitMethod });
    fireEvent.click(screen.getByRole('button', { name: 'Change title' }));
    fireEvent.click(screen.getByLabelText('cmsui.save'));

    await waitFor(() => expect(fetcher.submit).toHaveBeenCalledTimes(1));
    expect(fetcher.submit).toHaveBeenCalledWith(expected, {
      method: submitMethod,
      encType: 'application/json',
    });
  });

  it('shows an error that belongs to no field as a toast', () => {
    const { rerender } = renderForm();
    expect(showToast).not.toHaveBeenCalled();

    fetcher.data = { error: 'A translation in this language already exists' };
    act(() => {
      rerender(
        <ContentForm
          content={content as any}
          path="/en/page"
          schema={schema}
          breadcrumbs={[
            { '@id': '/', title: 'Home' },
            { '@id': '/en/page', title: 'Page' },
          ]}
          submitMethod="patch"
        />,
      );
    });

    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'cmsui.saveFailed',
        description: 'A translation in this language already exists',
        className: 'error',
      }),
    );
  });

  // A title changed in the Content tab, where the blocks editor isn't shown.
  describe('title block on save', () => {
    const titleNode = (...children: object[]) => ({
      type: 'title',
      id: 'title-id',
      children,
    });
    const body = { type: 'p', children: [{ text: 'Body' }] };
    const blocksWith = (...value: object[]) => ({
      main: { '@type': 'plate', value },
    });
    const page = {
      ...content,
      blocks: blocksWith(titleNode({ text: 'Page' }), body),
    };
    const link = {
      type: 'a',
      url: 'https://plone.org',
      children: [{ text: 'Plone' }],
    };

    const save = async (
      changes: Record<string, unknown>,
      props: Record<string, unknown> = {},
    ) => {
      renderForm({ content: page, ...props });
      act(() => {
        for (const [field, value] of Object.entries(changes)) {
          editor.form?.setFieldValue(field, value);
        }
      });
      showContentTab();
      fireEvent.click(screen.getByLabelText('cmsui.save'));
      await waitFor(() => expect(fetcher.submit).toHaveBeenCalledTimes(1));
      return fetcher.submit.mock.calls[0][0];
    };

    it('writes a changed title into it', async () => {
      expect(await save({ title: 'New title' })).toEqual({
        title: 'New title',
        blocks: blocksWith(titleNode({ text: 'New title' }), body),
      });
    });

    it('fills it in a new item', async () => {
      const added = {
        '@type': 'Document',
        title: '',
        blocks: blocksWith(titleNode({ text: '' }), body),
      };
      expect(
        await save(
          { title: 'Library' },
          { content: added, submitMethod: 'post' },
        ),
      ).toEqual({
        '@type': 'Document',
        title: 'Library',
        blocks: blocksWith(titleNode({ text: 'Library' }), body),
      });
    });

    it('does not send the blocks when only another field changed', async () => {
      expect(await save({ description: 'About' })).toEqual({
        description: 'About',
      });
    });

    it('keeps a link whose text makes up the title', async () => {
      const linked = {
        ...content,
        title: 'About Plone',
        blocks: blocksWith(
          titleNode({ text: 'About ' }, link, { text: '' }),
          body,
        ),
      };
      expect(await save({ description: 'About' }, { content: linked })).toEqual(
        { description: 'About' },
      );
    });

    it('writes the title without the spaces that the backend strips', async () => {
      expect(await save({ title: '  New title ' })).toEqual({
        title: '  New title ',
        blocks: blocksWith(titleNode({ text: 'New title' }), body),
      });
    });

    // As typed in the title block, which the title follows.
    it.each(['Page ', ' Page'])(
      'takes spaces around the title as no difference in "%s"',
      async (text) => {
        const spaced = {
          ...content,
          blocks: blocksWith(titleNode({ text }), body),
        };
        expect(await save({ title: 'Page ' }, { content: spaced })).toEqual({
          title: 'Page ',
        });
      },
    );

    it.each([
      ['only spaces', '   '],
      ['not a string', null],
    ])('leaves it alone when the title is %s', async (_, title) => {
      expect(await save({ title })).toEqual({ title });
    });

    it.each([
      ['no title block', { blocks: blocksWith(body) }],
      ['no main region', { blocks: {} }],
      ['no blocks', {}],
    ])('sends only the title of a page with %s', async (_, fields) => {
      expect(
        await save(
          { title: 'New title' },
          { content: { ...content, ...fields } },
        ),
      ).toEqual({ title: 'New title' });
    });
  });
});
