import { useState } from 'react';
import { createInstance } from 'i18next';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import { createRoutesStub } from 'react-router';
import { Link } from 'react-aria-components';
import type { Meta, StoryObj } from '@storybook/react-vite';
import config from '@plone/registry';
import type {
  BlockExtension,
  BlocksConfig,
  SearchBlockFormData,
  SearchBlockState,
  SearchFacet,
} from '@plone/types';
import SearchBlock from '@plone/blocks/Search/SearchBlock';
import ListingBlockInfo from '@plone/blocks/Listing';
import SearchBlockInfo from '@plone/blocks/Search';
import { readAddress } from '@plone/blocks/Search/address';
import { getOtherViews, getViews } from '@plone/blocks/Search/views';
import common from '@plone/blocks/locales/en/common.json';
import '@plone/blocks/styles/content.css';

const i18n = createInstance();
i18n.use(initReactI18next).init({
  lng: 'en',
  defaultNS: 'common',
  resources: { en: { common } },
  interpolation: { escapeValue: false },
  initAsync: false,
});

// The block finds the types of its filters in the registry, and the links that
// `@plone/layout` registers in the app.
config.set('blocks', {
  ...config.blocks,
  blocksConfig: {
    ...config.blocks?.blocksConfig,
    listing: ListingBlockInfo,
    search: SearchBlockInfo,
  },
} as unknown as BlocksConfig);
config.registerComponent({ name: 'Link', component: Link });

const toOptions = (...labels: string[]) =>
  labels.map((label) => ({ value: label, label }));

const facets: SearchFacet[] = [
  {
    field: 'portal_type',
    name: 'portal_type',
    title: 'Type',
    type: 'checkboxFacet',
    kind: 'values',
    multiple: true,
    visibility: 'always',
    options: toOptions('News Item', 'Page', 'Event'),
    value: [],
  },
  {
    field: 'Subject',
    name: 'Subject',
    title: 'Topic',
    type: 'checkboxFacet',
    kind: 'values',
    multiple: true,
    visibility: 'always',
    options: toOptions(
      'Climate',
      'Culture',
      'Education',
      'Finance',
      'Health',
      'Housing',
      'Mobility',
      'Sports',
    ),
    value: [],
  },
  {
    field: 'effective',
    name: 'effective',
    title: 'Published',
    type: 'daterangeFacet',
    kind: 'dateRange',
    multiple: false,
    visibility: 'always',
    options: [],
    value: { from: '', to: '' },
  },
  {
    field: 'is_folderish',
    name: 'is_folderish',
    title: 'Has content inside',
    type: 'toggleFacet',
    kind: 'boolean',
    multiple: false,
    visibility: 'advanced',
    options: [],
    value: false,
  },
];

const items = [
  {
    '@id': '/library/annual-report',
    title: 'Annual report',
    description: 'What we did in the past year, with the accounts.',
  },
  {
    '@id': '/library/cycle-paths',
    title: 'Cycle paths: what residents told us',
    description: 'Answers of 1,900 residents about safety and lighting.',
  },
  {
    '@id': '/library/budget',
    title: 'Budget at a glance',
    description: 'The budget of the year in eight charts.',
  },
] as SearchBlockFormData['items'];

type StoryArgs = {
  layout: string;
  /** The address of the search. */
  address: string;
  data?: Partial<SearchBlockFormData>;
  /** The views that visitors can switch to. */
  availableViews?: string[];
  failed?: boolean;
  isLoading?: boolean;
  width?: number;
};

/**
 * The server answers each address with the results and the filters. Here the
 * filters follow the address, and the results are always the same ones.
 */
const SearchStory = ({
  layout,
  address,
  data,
  availableViews,
  failed,
  isLoading,
  width,
}: StoryArgs) => {
  const [search, setSearch] = useState(address);
  const views = getViews({ availableViews });
  const sortOptions = [
    { value: '-effective', title: 'Publication date', isDate: true },
    { value: 'effective', title: 'Publication date', isDate: true },
    { value: 'sortable_title', title: 'Title', isDate: false },
  ];
  const { choices } = readAddress(new URLSearchParams(search), {
    blockId: 'story',
    several: false,
    readPlain: true,
    facets,
    sortOptions: sortOptions.map(({ value }) => value),
    views: getOtherViews(views),
  });
  const state: SearchBlockState = {
    blockId: 'story',
    path: '',
    names: { text: 'SearchableText', sort: 'sort', view: 'view' },
    otherParams: [],
    text: choices.text,
    sort: choices.sort,
    sortOptions,
    view: choices.view,
    views,
    facets: facets.map((facet) => ({
      ...facet,
      value: choices.facets[facet.field],
    })),
    failed,
  };

  return (
    <I18nextProvider i18n={i18n}>
      <div className="block-search" style={{ maxWidth: width }}>
        <SearchBlock
          data={{
            '@type': 'search',
            headline: 'Publications',
            items,
            pagination: { page: 1, total: 3 },
            ...data,
          }}
          variation={
            SearchBlockInfo.variations.find(
              ({ id }) => id === layout,
            ) as BlockExtension
          }
          state={state}
          navigate={(href) => setSearch(href.split('?')[1] ?? '')}
          isLoading={isLoading}
        />
      </div>
    </I18nextProvider>
  );
};

const meta = {
  title: 'Blocks/Search',
  component: SearchStory,
  parameters: { layout: 'padded' },
  // The results ask the root route if the visitor is logged in.
  decorators: [
    (Story) => {
      const [Page] = useState(() =>
        createRoutesStub([{ id: 'root', path: '/', Component: Story }]),
      );
      return <Page />;
    },
  ],
  args: { layout: 'facetsRightSide', address: '' },
  argTypes: {
    layout: {
      control: 'select',
      options: SearchBlockInfo.variations.map(({ id }) => id),
    },
  },
} satisfies Meta<typeof SearchStory>;

export default meta;

type Story = StoryObj<typeof meta>;

export const FiltersOnTheRight: Story = {};

export const FiltersOnTheLeft: Story = { args: { layout: 'facetsLeftSide' } };

export const FiltersAtTheTop: Story = { args: { layout: 'facetsTopSide' } };

export const ChosenFilters: Story = {
  args: {
    address: 'SearchableText=report&Subject=Finance&effective.from=2026-01-01',
  },
};

/** Visitors switch between the views of the results. */
export const Views: Story = { args: { availableViews: ['summary'] } };

/** Without room for the filters, they open in a panel. */
export const Narrow: Story = {
  args: { address: 'Subject=Finance', width: 390 },
};

export const NoResults: Story = {
  args: {
    address: 'SearchableText=regatta',
    data: { items: [], pagination: { page: 1, total: 0 } },
  },
};

export const Failed: Story = {
  args: { failed: true, data: { items: [], pagination: undefined } },
};

export const Loading: Story = { args: { isLoading: true } };
