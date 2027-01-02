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
        fields: [
          'headline',
          'querystring',
          'showSearchInput',
          'searchInputPrompt',
          'searchButtonLabel',
          'facetsTitle',
          'showSortOn',
          'showTotalResults',
        ],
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
      showSearchInput: {
        title: 'Show the search field',
        type: 'boolean',
        default: true,
      },
      searchInputPrompt: {
        title: 'Text in the empty search field',
      },
      searchButtonLabel: {
        title: 'Label of the search button',
      },
      facetsTitle: {
        title: 'Title of the filters',
      },
      showSortOn: {
        title: 'Let visitors sort the results',
        type: 'boolean',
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
