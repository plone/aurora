import type {
  QuerystringParameter,
  SearchBlockFormData,
  SearchFacetSettings,
} from '@plone/types';
import { mapBlockNodes } from '../helpers/mapBlockNodes';

type Data = Record<string, unknown>;

const isObject = (value: unknown): value is Data =>
  !!value && typeof value === 'object' && !Array.isArray(value);

/** Volto's select widget stored the whole option, `{ label, value }`. */
const optionValue = (option: unknown): unknown =>
  isObject(option) ? option.value : option;

function migrateFacet(facet: Data, index: number): SearchFacetSettings {
  const { hidden, advanced, ...rest } = facet;
  const field = optionValue(facet.field);
  return {
    ...rest,
    '@id': String(facet['@id'] || field || index + 1),
    ...(field !== undefined && { field: String(field ?? '') }),
    ...(!rest.visibility && hidden ? { visibility: 'hidden' } : {}),
    ...(!rest.visibility && advanced && !hidden
      ? { visibility: 'advanced' }
      : {}),
  };
}

/**
 * The data of a Search block in the shape of Plone Aurora, from data that
 * Volto saved. It leaves data that already has the shape as it is, and keeps
 * what it doesn't know.
 *
 * - The query is in `querystring`, as in the Listing block, and not in
 *   `query`.
 * - The `field` of a filter is the name of its index, and not an option.
 * - A filter's `hidden` and `advanced` are one setting, `visibility`.
 * - `showSearchInput` and `showSearchButton` are gone: the block always has
 *   the field and its button. Without the button, Volto searched at each key
 *   press. Their texts, `searchInputPrompt` and `searchButtonLabel`, aren't
 *   in the form of Volto, and the block has translated ones.
 * - `showSortOn` is gone: the sort order shows if it has `sortOnOptions`.
 * - `availableViews` is gone if it has only one: Volto didn't show a switch.
 */
export function migrateSearchData<T extends object>(
  data: T,
): T & SearchBlockFormData {
  const { query, ...migrated } = data as Data;
  delete migrated.showSearchButton;
  delete migrated.showSearchInput;
  delete migrated.searchInputPrompt;
  delete migrated.searchButtonLabel;
  // It's data of Volto if it has the switch of the sort order, or `query`.
  if (query || 'showSortOn' in migrated) {
    // Volto shows the sort orders only with the switch on, and the views only
    // if there are two.
    if (!migrated.showSortOn) delete migrated.sortOnOptions;
    const views = migrated.availableViews;
    if (!Array.isArray(views) || views.length < 2) {
      delete migrated.availableViews;
    }
  }
  delete migrated.showSortOn;
  if (!migrated.querystring && query) {
    migrated.querystring = (
      Array.isArray(query) ? { query } : query
    ) as QuerystringParameter;
  }
  if (Array.isArray(migrated.facets)) {
    migrated.facets = migrated.facets.filter(isObject).map(migrateFacet);
  }
  if (Array.isArray(migrated.sortOnOptions)) {
    migrated.sortOnOptions = migrated.sortOnOptions
      .map(optionValue)
      .filter((option) => typeof option === 'string' && option);
  }
  return migrated as T & SearchBlockFormData;
}

/** Converts the Search blocks of Volto in a Plate value, at any depth. */
export function migrateSearchBlocks<T>(value: T): T {
  return mapBlockNodes(value, 'search', migrateSearchData);
}
