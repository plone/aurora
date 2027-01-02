import { useState } from 'react';
import { createInstance } from 'i18next';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import { createRoutesStub } from 'react-router';
import type { Meta, StoryObj } from '@storybook/react-vite';
import config from '@plone/registry';
import {
  FormProvider,
  useFieldValue,
  useFormStore,
  useSetFieldValue,
} from '@plone/helpers';
import type { BlocksConfig } from '@plone/types';
import ListingBlockInfo from '@plone/blocks/Listing';
import SearchBlockInfo from '@plone/blocks/Search';
import blocksMessages from '@plone/blocks/locales/en/common.json';
import messages from '../locales/en/common.json';
import { indexes } from '../components/SearchBlockWidgets/fixtures';
import { SearchFiltersWidget } from '../components/SearchBlockWidgets/SearchFiltersWidget';
import { SearchOrderWidget } from '../components/SearchBlockWidgets/SearchOrderWidget';
import { SearchResultsWidget } from '../components/SearchBlockWidgets/SearchResultsWidget';

const i18n = createInstance();
i18n.use(initReactI18next).init({
  lng: 'en',
  defaultNS: 'common',
  resources: { en: { common: { ...messages, ...blocksMessages } } },
  interpolation: { escapeValue: false },
  initAsync: false,
});

config.set('blocks', {
  ...config.blocks,
  blocksConfig: {
    ...config.blocks?.blocksConfig,
    listing: ListingBlockInfo,
    search: SearchBlockInfo,
  },
} as unknown as BlocksConfig);

const Field = ({ name, widget: Widget }: { name: string; widget: any }) => {
  const value = useFieldValue(name);
  const setValue = useSetFieldValue(name);
  return <Widget name={name} value={value} onChange={setValue} />;
};

/** The widgets of the Search block, as they are in its form. */
const SettingsStory = ({ values }: { values: Record<string, unknown> }) => {
  const form = useFormStore<Record<string, unknown>>({
    key: 'story',
    initialValues: values,
  });
  return (
    <I18nextProvider i18n={i18n}>
      <FormProvider form={form}>
        <div style={{ width: 300 }}>
          <Field name="facets" widget={SearchFiltersWidget} />
          <Field name="sortOnOptions" widget={SearchOrderWidget} />
          <Field name="listingBodyTemplate" widget={SearchResultsWidget} />
        </div>
      </FormProvider>
    </I18nextProvider>
  );
};

const meta = {
  title: 'Widgets/Search block settings',
  component: SettingsStory,
  decorators: [
    (Story) => {
      const [Page] = useState(() =>
        createRoutesStub([
          { path: '/', Component: Story },
          { path: '/@queryStringOptions', loader: () => ({ indexes }) },
        ]),
      );
      return <Page />;
    },
  ],
} satisfies Meta<typeof SettingsStory>;

export default meta;

type Story = StoryObj<typeof meta>;

const querystring = {
  query: [],
  sort_on: 'effective',
  sort_order: 'descending',
};

export const NoFilters: Story = { args: { values: { querystring } } };

export const Filters: Story = {
  args: {
    values: {
      querystring,
      sortOnOptions: ['effective', 'sortable_title'],
      facets: [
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
          title: 'Published',
          type: 'daterangeFacet',
          visibility: 'advanced',
        },
      ],
    },
  },
};

/** The filters that visitors don't see say why. */
export const Problems: Story = {
  args: {
    values: {
      querystring,
      facets: [
        { '@id': '1', field: 'Subject', type: 'checkboxFacet' },
        { '@id': '2', field: 'Subject', type: 'selectFacet' },
        { '@id': '3', field: 'removed_index', type: 'selectFacet' },
        { '@id': '4' },
      ],
    },
  },
};
