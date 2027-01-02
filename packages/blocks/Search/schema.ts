import type { JSONSchema } from '@plone/types';

/**
 * The settings of the search block. The filters and the sort orders of a
 * block are kept as they are, until they have a form of their own.
 */
export function SearchSchema(): JSONSchema {
  return {
    title: 'Search',
    fieldsets: [
      {
        id: 'default',
        title: 'Default',
        fields: ['headline', 'querystring', 'facetsTitle', 'showTotalResults'],
      },
    ],
    properties: {
      headline: {
        title: 'Headline',
      },
      querystring: {
        title: 'Query',
        description:
          'The content that visitors search in. Without criteria, it is the whole site.',
        widget: 'querystring',
      },
      facetsTitle: {
        title: 'Title of the filters',
      },
      showTotalResults: {
        title: 'Show the number of results',
        type: 'boolean',
        default: true,
      },
    },
    required: [],
  };
}
