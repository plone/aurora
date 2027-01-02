import type { BlockConfigBase, JSONSchema } from '@plone/types';

/**
 * The settings of the search block. Each of its widgets is a group of the
 * form, and some also write in `querystring`, which has the order and the
 * number of results.
 */
export function SearchSchema(): JSONSchema {
  return {
    title: 'Search',
    fieldsets: [
      {
        id: 'default',
        title: 'Default',
        fields: [
          'headline',
          'querystring',
          'facets',
          'sortOnOptions',
          'listingBodyTemplate',
        ],
      },
    ],
    properties: {
      headline: {
        title: 'Headline',
      },
      querystring: {
        title: 'Where to search',
        widget: 'querystring',
        usage: 'search',
      },
      facets: {
        title: 'Filters for visitors',
        widget: 'search_filters',
      },
      sortOnOptions: {
        title: 'Order',
        widget: 'search_order',
      },
      listingBodyTemplate: {
        title: 'Results',
        widget: 'search_results',
      },
    },
    required: [],
  };
}

/** The variation is the layout, and the last field instead of the first one. */
export const withLayoutField: NonNullable<
  BlockConfigBase['schemaEnhancer']
> = ({ schema }) => {
  const [first, ...rest] = schema.fieldsets;
  if (!first?.fields.includes('variation')) return schema;
  const fields = first.fields.filter((field) => field !== 'variation');
  return {
    ...schema,
    properties: {
      ...schema.properties,
      variation: { ...schema.properties.variation, title: 'Layout' },
    },
    fieldsets: [{ ...first, fields: [...fields, 'variation'] }, ...rest],
  };
};
