import type { ReactNode } from 'react';
import { createRoutesStub } from 'react-router';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { axe } from 'jest-axe';
import i18next from 'i18next';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import config from '@plone/registry';
import {
  FormProvider,
  useFieldValue,
  useFormStore,
  useSetFieldValue,
  type FormApi,
} from '@plone/helpers';
import type { BlocksConfig, SearchFacetType } from '@plone/types';
import SearchBlockInfo from '@plone/blocks/Search';
import blocksMessages from '@plone/blocks/locales/en/common.json';
import messages from '../../locales/en/common.json';
import { TextWidget } from '../TextWidget/TextWidget';
import { indexes } from './fixtures';
import { SearchFiltersWidget } from './SearchFiltersWidget';
import { SearchOrderWidget } from './SearchOrderWidget';
import { SearchResultsWidget } from './SearchResultsWidget';

const i18n = i18next.createInstance();
i18n.use(initReactI18next).init({
  lng: 'en',
  defaultNS: 'common',
  resources: { en: { common: { ...messages, ...blocksMessages } } },
  interpolation: { escapeValue: false },
  initAsync: false,
});

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value));
const facetWidgets = SearchBlockInfo.extensions!.facetWidgets;
const buttons: SearchFacetType = {
  ...facetWidgets.types[0],
  id: 'buttonsFacet',
  title: 'Buttons',
  schemaEnhancer: ({ schema }) => ({
    ...schema,
    fieldsets: [{ id: 'default', title: 'Default', fields: ['note'] }],
    properties: { note: { title: 'Note' } },
  }),
};

beforeAll(() => {
  window.matchMedia ??= vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

beforeEach(() => {
  config.set('widgets', {} as any);
  config.registerDefaultWidget(TextWidget);
  config.set('blocks', {
    blocksConfig: {
      search: SearchBlockInfo,
      listing: {
        variations: [
          { id: 'default', title: 'Default', isDefault: true },
          { id: 'summary', title: 'Summary' },
        ],
      },
    },
  } as unknown as BlocksConfig);
});

let form!: FormApi<Record<string, unknown>>;

/** A widget as the field of a form, the way `SchemaField` renders it. */
function Field({ name, widget: Widget }: { name: string; widget: any }) {
  const value = useFieldValue(name);
  const setValue = useSetFieldValue(name);
  return <Widget name={name} value={value} onChange={setValue} />;
}

async function renderWidget(
  name: string,
  widget: unknown,
  initialValues: Record<string, unknown> = {},
) {
  function Form({ children }: { children: ReactNode }) {
    form = useFormStore<Record<string, unknown>>({
      key: 'test',
      initialValues: clone(initialValues),
    });
    return <FormProvider form={form}>{children}</FormProvider>;
  }
  const Page = createRoutesStub([
    {
      path: '/',
      Component: () => (
        <I18nextProvider i18n={i18n}>
          <Form>
            <Field name={name} widget={widget} />
          </Form>
        </I18nextProvider>
      ),
    },
    { path: '/@queryStringOptions', loader: () => ({ indexes }) },
  ]);
  const view = render(<Page />);
  // Until the fields of the site are there.
  await screen.findAllByRole('group');
  return view;
}

const facets = [
  {
    '@id': '1',
    field: 'Subject',
    title: 'Topic',
    type: 'checkboxFacet',
    multiple: true,
  },
  {
    '@id': '2',
    field: 'effective',
    type: 'daterangeFacet',
    visibility: 'advanced',
  },
];
const stored = () => form.getValues().facets as any[];

describe('SearchFiltersWidget', () => {
  const renderFilters = (values: Record<string, unknown> = { facets }) =>
    renderWidget('facets', SearchFiltersWidget, values);

  it('has a row for each filter that says how it is', async () => {
    const { container } = await renderFilters();
    expect(
      await screen.findByText('Effective date', { selector: 'span, div' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Topic')).toBeInTheDocument();
    expect(screen.getByText('Checkboxes, several')).toBeInTheDocument();
    expect(
      screen.getByText('Dates, from and to · More filters'),
    ).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('starts from common filters, without any', async () => {
    await renderFilters({});
    fireEvent.click(await screen.findByRole('button', { name: 'Published' }));
    expect(stored()).toEqual([
      {
        '@id': expect.any(String),
        field: 'effective',
        title: 'Published',
        type: 'daterangeFacet',
      },
    ]);
    expect(screen.queryByText('Start from')).not.toBeInTheDocument();
  });

  it('adds a filter, which opens and takes the focus', async () => {
    const { container } = await renderFilters();
    await screen.findByText('Effective date');
    const add = screen.getByRole('button', { name: 'Add filter' });
    add.focus();
    fireEvent.click(add);
    const editor = screen.getByRole('group', {
      name: 'Settings of the filter',
    });
    await waitFor(() => expect(editor).toHaveFocus());
    expect(stored()).toHaveLength(3);
    expect(await axe(container)).toHaveNoViolations();

    // Closed without a field, it says what is missing.
    fireEvent.click(within(editor).getByRole('button', { name: 'Done' }));
    expect(
      screen.getByText('Choose the field to filter by, or remove this filter.'),
    ).toBeInTheDocument();
  });

  it('changes how a filter shows', async () => {
    await renderFilters();
    await screen.findByText('Effective date');
    fireEvent.click(screen.getByText('Topic'));
    fireEvent.click(await screen.findByRole('radio', { name: 'Dropdown' }));
    expect(stored()[0]).toEqual({
      '@id': '1',
      field: 'Subject',
      title: 'Topic',
      type: 'selectFacet',
    });
    // A dropdown has one value.
    expect(
      screen.queryByRole('switch', { name: 'Choose several' }),
    ).not.toBeInTheDocument();
  });

  it('shows the settings that a type of an add-on has', async () => {
    config.blocks.blocksConfig.search = {
      ...SearchBlockInfo,
      extensions: {
        ...SearchBlockInfo.extensions,
        facetWidgets: {
          ...facetWidgets,
          types: [...facetWidgets.types, buttons],
        },
      },
    } as any;
    await renderFilters({ facets: [{ ...facets[0], type: 'buttonsFacet' }] });
    fireEvent.click(await screen.findByText('Buttons, several'));
    fireEvent.change(await screen.findByRole('textbox', { name: 'Note' }), {
      target: { value: 'Hello' },
    });
    expect(stored()[0].note).toBe('Hello');
  });

  it('says why visitors do not see a filter', async () => {
    await renderFilters({
      facets: [
        ...facets,
        { '@id': '3', field: 'Subject', type: 'selectFacet' },
        { '@id': '4', field: 'gone', type: 'selectFacet' },
      ],
    });
    expect(
      await screen.findByText(/This site has no field “gone”/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Another filter uses the same field/),
    ).toBeInTheDocument();
  });
});

describe('SearchOrderWidget', () => {
  it('stores the order in the query, and the fields for visitors', async () => {
    const query = [{ i: 'path', o: 'path', v: '/' }];
    const { container } = await renderWidget(
      'sortOnOptions',
      SearchOrderWidget,
      {
        querystring: {
          query,
          b_size: 5,
          sort_on: 'effective',
          sort_order: 'descending',
        },
        sortOnOptions: ['sortable_title'],
      },
    );
    const start = await screen.findByRole('button', {
      name: /Effective date, newest first/,
    });
    expect(screen.getByRole('grid')).toHaveTextContent('Title');
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.click(start);
    fireEvent.click(
      await screen.findByRole('option', { name: 'Title, Z to A' }),
    );
    expect(form.getValues().querystring).toEqual({
      query,
      b_size: 5,
      sort_on: 'sortable_title',
      sort_order: 'descending',
    });
  });
});

describe('SearchResultsWidget', () => {
  it('stores the variation, the size and the number of results', async () => {
    const { container } = await renderWidget(
      'listingBodyTemplate',
      SearchResultsWidget,
      { querystring: { sort_on: 'effective', limit: 20 } },
    );
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Per page' }), {
      target: { value: '5' },
    });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'At most' }), {
      target: { value: '' },
    });
    expect(form.getValues().querystring).toEqual({
      sort_on: 'effective',
      b_size: 5,
    });
    fireEvent.click(screen.getByRole('switch', { name: 'Number of results' }));
    expect(form.getValues().showTotalResults).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: /Show as/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'With images' }));
    expect(form.getValues().listingBodyTemplate).toBe('summary');
  });

  it('stores the views to switch to, and keeps the unknown ones', async () => {
    await renderWidget('listingBodyTemplate', SearchResultsWidget, {
      listingBodyTemplate: 'default',
      availableViews: ['cards', 'summary'],
    });
    const tags = screen.getByRole('grid');
    expect(within(tags).getAllByRole('row')).toHaveLength(1);
    expect(tags).toHaveTextContent('With images');

    // The view of the block and the other one change places.
    fireEvent.click(screen.getByRole('button', { name: /Show as/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'With images' }));
    expect(form.getValues()).toMatchObject({
      listingBodyTemplate: 'summary',
      availableViews: ['cards', 'default'],
    });

    fireEvent.click(
      within(screen.getByRole('grid')).getByRole('button', { name: /Remove/ }),
    );
    expect(form.getValues().availableViews).toEqual(['cards']);
  });
});
