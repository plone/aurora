import type {
  ListingPagination,
  SearchBlockState,
  SearchDateRange,
  SearchFacetType,
  SearchFacetValue,
} from '@plone/types';
import { getPageKey } from '../Listing/pagination';
import { getOtherViews } from './views';

/** What the visitor chose: the part of the address that is of the block. */
export interface SearchChoices {
  text: string;
  sort: string;
  /** The view of the results, or an empty string for the one of the block. */
  view: string;
  /** By the index of the filter. */
  facets: Record<string, SearchFacetValue>;
}

/** The filters of a block that the address is read for. */
export type FacetDefinition = {
  field: string;
  kind: SearchFacetType['kind'];
  multiple: boolean;
};

// More values than a visitor chooses, so an address can't grow the query.
const MAX_VALUES = 100;

const TEXT = 'SearchableText';
const SORT = 'sort';
const VIEW = 'view';
const TRUE_VALUES = ['true', '1', 'on'];

/**
 * The name of a parameter of the block: as it is, or with the id of the block
 * when the page has several blocks with results, as `getPageKey` does.
 */
export const getParameterName = (
  name: string,
  blockId: string,
  several: boolean,
) => name + getPageKey(blockId, several).slice('page'.length);

export const getNames = (blockId: string, several: boolean) => ({
  text: getParameterName(TEXT, blockId, several),
  sort: getParameterName(SORT, blockId, several),
  view: getParameterName(VIEW, blockId, several),
});

/** The parameters with the ends of a range: `effective.from=2027-01-01`. */
export const getRangeNames = (name: string, field: string) => {
  const suffix = name.slice(field.length);
  return {
    from: `${field}.from${suffix}`,
    to: `${field}.to${suffix}`,
  };
};

/** A day as `YYYY-MM-DD`, from a date or the start of one, or nothing. */
export function toDay(value: unknown): string {
  const day = /^\d{4}-\d{2}-\d{2}/.exec(String(value ?? '').trim())?.[0];
  if (!day) return '';
  const date = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().startsWith(day) &&
    day > '0000'
    ? day
    : '';
}

export const emptyValue = (kind: SearchFacetType['kind']): SearchFacetValue => {
  if (kind === 'dateRange') return { from: '', to: '' };
  return kind === 'boolean' ? false : [];
};

/** Whether the visitor chose something in a filter. */
export function hasValue(value: SearchFacetValue | undefined): boolean {
  if (Array.isArray(value)) return value.length > 0;
  if (value && typeof value === 'object') return !!(value.from || value.to);
  return !!value;
}

function toValue(
  { kind, multiple }: FacetDefinition,
  raw: unknown[],
): SearchFacetValue {
  if (kind === 'boolean') {
    return raw.some((value) => TRUE_VALUES.includes(String(value)));
  }
  const values = [
    ...new Set(
      raw
        .filter((value) => ['string', 'number'].includes(typeof value))
        .map((value) => String(value).trim())
        .filter(Boolean),
    ),
  ];
  return values.slice(0, multiple ? MAX_VALUES : 1);
}

function readFacet(
  search: URLSearchParams,
  facet: FacetDefinition,
  name: string,
): SearchFacetValue {
  if (facet.kind === 'dateRange') {
    const names = getRangeNames(name, facet.field);
    return {
      from: toDay(search.get(names.from)),
      to: toDay(search.get(names.to)),
    };
  }
  return toValue(facet, search.getAll(name));
}

/**
 * The criteria of an address of Volto's Search block: `query`, a JSON list of
 * `{ i, o, v }`. Only the index and the value count: how a filter compares
 * them is up to the block, and not to the address.
 */
function readVoltoQuery(search: URLSearchParams): Map<string, unknown> {
  const criteria = new Map<string, unknown>();
  try {
    const query = JSON.parse(search.get('query') ?? '[]');
    for (const criterion of Array.isArray(query) ? query : []) {
      if (typeof criterion?.i === 'string') {
        criteria.set(criterion.i, criterion.v);
      }
    }
  } catch {
    // Not an address of Volto.
  }
  return criteria;
}

function toVoltoValue(
  facet: FacetDefinition,
  value: unknown,
): SearchFacetValue {
  const values = Array.isArray(value) ? value : [value];
  if (facet.kind === 'dateRange') {
    return { from: toDay(values[0]), to: toDay(values[1]) };
  }
  // A filter with a switch was a criterion without a value.
  if (facet.kind === 'boolean') {
    return values[0] !== false && values[0] !== 'false';
  }
  return toValue(facet, values);
}

/** Volto's `sort_on` and `sort_order`, as the value of `sort`. */
function readVoltoSort(search: URLSearchParams): string {
  const index = search.get('sort_on');
  if (!index) return '';
  return search.get('sort_order') === 'descending' ? `-${index}` : index;
}

/** The parameters that Volto's Search block added to the address. */
const VOLTO_PARAMETERS = [
  'query',
  'sort_on',
  'sort_order',
  'b_size',
  'limit',
  'depth',
];

/**
 * Reads what the visitor chose from the address. A parameter that isn't of
 * the block or of one of its filters stays in `otherParams`.
 *
 * With `readPlain`, it also understands the addresses without the id of a
 * block, in a page that now has several: old links go to its first search.
 */
export function readAddress(
  search: URLSearchParams,
  {
    blockId,
    several,
    readPlain,
    facets,
    sortOptions,
    views,
  }: {
    blockId: string;
    several: boolean;
    readPlain: boolean;
    facets: FacetDefinition[];
    sortOptions: string[];
    /** The views that the visitor can switch to. */
    views: string[];
  },
): { choices: SearchChoices; otherParams: Array<[string, string]> } {
  const own = new Set<string>([getPageKey(blockId, several)]);

  const read = (isSeveral: boolean): SearchChoices => {
    const names = getNames(blockId, isSeveral);
    own.add(names.text);
    own.add(names.sort);
    own.add(names.view);
    const values = facets.map((facet) => {
      const name = getParameterName(facet.field, blockId, isSeveral);
      const range = getRangeNames(name, facet.field);
      [name, range.from, range.to].forEach((param) => own.add(param));
      return [facet.field, readFacet(search, facet, name)] as const;
    });
    return {
      text: (search.get(names.text) ?? '').trim(),
      sort: search.get(names.sort) ?? '',
      view: search.get(names.view) ?? '',
      facets: Object.fromEntries(values),
    };
  };
  const isEmpty = (choices: SearchChoices) =>
    !choices.text &&
    !choices.sort &&
    !choices.view &&
    !Object.values(choices.facets).some(hasValue);

  let choices = read(several);
  if (readPlain) {
    if (several && isEmpty(choices)) choices = read(false);
    VOLTO_PARAMETERS.forEach((param) => own.add(param));
    const criteria = readVoltoQuery(search);
    const text = criteria.get(TEXT);
    choices = {
      text: choices.text || (typeof text === 'string' ? text.trim() : ''),
      sort: choices.sort || readVoltoSort(search),
      view: choices.view,
      facets: Object.fromEntries(
        facets.map((facet) => {
          const value = choices.facets[facet.field];
          return [
            facet.field,
            !hasValue(value) && criteria.has(facet.field)
              ? toVoltoValue(facet, criteria.get(facet.field))
              : value,
          ];
        }),
      ),
    };
  }
  if (!sortOptions.includes(choices.sort)) choices.sort = '';
  if (!views.includes(choices.view)) choices.view = '';

  return {
    choices,
    otherParams: [...search.entries()].filter(([name]) => !own.has(name)),
  };
}

export type AddressState = Pick<
  SearchBlockState,
  'names' | 'otherParams' | 'path'
> & {
  facets: Array<Pick<SearchBlockState['facets'][number], 'field' | 'name'>>;
};

/**
 * The parameters of the address for what the visitor chose, without the page:
 * another search starts again from the first one.
 */
export function getSearchParams(
  state: AddressState,
  choices: SearchChoices,
): URLSearchParams {
  const params = new URLSearchParams(state.otherParams);
  const text = choices.text.trim();
  if (text) params.set(state.names.text, text);
  for (const { field, name } of state.facets) {
    const value = choices.facets[field];
    if (Array.isArray(value)) {
      value.forEach((item) => params.append(name, item));
    } else if (value && typeof value === 'object') {
      const names = getRangeNames(name, field);
      if (value.from) params.set(names.from, value.from);
      if (value.to) params.set(names.to, value.to);
    } else if (value) {
      params.set(name, 'true');
    }
  }
  if (choices.sort) params.set(state.names.sort, choices.sort);
  if (choices.view) params.set(state.names.view, choices.view);
  return params;
}

export function getSearchHref(state: AddressState, choices: SearchChoices) {
  const query = getSearchParams(state, choices).toString();
  return `${state.path}${query ? `?${query}` : ''}`;
}

/**
 * The address of the same results in another view. It keeps the page, unless
 * the visitor has just chosen something else, which starts from the first one.
 */
export function getViewHref(
  state: SearchBlockState,
  choices: SearchChoices,
  view: string,
  pagination?: Pick<ListingPagination, 'page' | 'pageKey'>,
) {
  const params = getSearchParams(state, { ...choices, view });
  const isSameSearch =
    getSearchHref(state, { ...choices, view: '' }) ===
    getSearchHref(state, { ...getChoices(state), view: '' });
  const { page, pageKey } = pagination ?? {};
  if (isSameSearch && pageKey && page && page > 1) {
    params.set(pageKey, String(page));
  }
  const query = params.toString();
  return `${state.path}${query ? `?${query}` : ''}`;
}

/** What the visitor chose, from the state that the server filled in. */
export function getChoices(state: SearchBlockState): SearchChoices {
  return {
    text: state.text,
    sort: state.sort,
    view: state.view,
    facets: Object.fromEntries(
      state.facets.map(({ field, value }) => [field, value]),
    ),
  };
}

/**
 * What the fields of the form have, which can differ from the address: the
 * visitor can use them before the page is interactive.
 */
export function readForm(
  form: HTMLFormElement,
  state: SearchBlockState,
): SearchChoices {
  const fields = new URLSearchParams();
  new FormData(form).forEach((value, name) => {
    if (typeof value === 'string') fields.append(name, value);
  });
  const { choices } = readAddress(fields, {
    blockId: state.blockId,
    several: state.names.text !== TEXT,
    readPlain: false,
    facets: state.facets,
    sortOptions: state.sortOptions.map(({ value }) => value),
    views: getOtherViews(state.views),
  });
  // The filters that aren't in the form keep what the address has.
  const hidden = state.facets.filter(
    ({ visibility }) => visibility === 'hidden',
  );
  return {
    ...choices,
    facets: {
      ...choices.facets,
      ...Object.fromEntries(hidden.map(({ field, value }) => [field, value])),
    },
  };
}

/** One chosen value, which the visitor can remove. */
export type Chosen = {
  key: string;
  field: string;
  title: string;
  kind: SearchFacetType['kind'];
  label: string;
  range?: SearchDateRange;
  /** The choices without this one. */
  without: SearchChoices;
};

/** The chosen values of the filters, one by one. */
export function getChosen(
  state: SearchBlockState,
  choices: SearchChoices,
): Chosen[] {
  const change = (field: string, value: SearchFacetValue) => ({
    ...choices,
    facets: { ...choices.facets, [field]: value },
  });
  return state.facets.flatMap((facet) => {
    const { field, title, kind, options } = facet;
    const value = choices.facets[field];
    if (!hasValue(value)) return [];
    if (Array.isArray(value)) {
      return value.map((item) => ({
        key: `${field}:${item}`,
        field,
        title,
        kind,
        label: options.find((option) => option.value === item)?.label ?? item,
        without: change(
          field,
          value.filter((other) => other !== item),
        ),
      }));
    }
    return [
      {
        key: field,
        field,
        title,
        kind,
        label: title,
        ...(typeof value === 'object' && { range: value }),
        without: change(field, emptyValue(kind)),
      },
    ];
  });
}
