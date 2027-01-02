import type { Content } from '../content';
import type {
  AvailableBlocks,
  BlockExtension,
  BlocksConfigData,
  JSONSchema,
} from '../config/Blocks';
import type { IntlShape } from '../i18n';
import type { Location, History } from '../router';
import { Brain, QuerystringParameter } from '../services';

export interface BaseBlockFormData<TType extends string = string> {
  '@type': TType;
  variation?: string;
  [x: string]: any;
}

export interface ListingBlockFormData extends BaseBlockFormData {
  '@type': 'listing';
  variation?: string;
  headline?: string;
  headlineTag?: 'h2' | 'h3';
  querystring?: QuerystringParameter;
  items?: Brain[];
  /** The page of the results in `items`, given with them. */
  pagination?: ListingPagination;
}

/** The props of the `template` of a Listing block's variation. */
export interface ListingTemplateProps {
  /** The results to show, at least one. */
  items: Brain[];
  /** The data of the block, with the settings a variation adds. */
  data: ListingBlockFormData;
  /** The heading level of the items' titles, below the headline's. */
  titleTag: 'h3' | 'h4';
  /**
   * The `id` for the first item, which the links to the other pages of the
   * listing point to. Without it, the headline has it, or there are no pages.
   */
  anchorId?: string;
  /** Whether it's in the editor, where the items aren't links. */
  isEditMode?: boolean;
}

export interface ListingPagination {
  /** The current page, starting from 1. */
  page: number;
  /** The number of results of the query, in all pages. */
  total: number;
  /** The number of items in a page, the one the results were paged by. */
  pageSize?: number;
  /**
   * The URL parameter with the page, the path and query string of the page
   * the listing is in, and the id of the listing, to link to its pages.
   * Without them, as in the editor, the pages aren't links.
   */
  pageKey?: string;
  path?: string;
  search?: string;
  blockId?: string;
}

/** When a filter of a Search block shows. */
export type SearchFacetVisibility =
  /** With the other filters. */
  | 'always'
  /** Under "More filters". */
  | 'advanced'
  /** Never, but a link to the page can still use it. */
  | 'hidden';

/** A filter of a Search block, as the block stores it. */
export interface SearchFacetSettings {
  '@id': string;
  title?: string;
  /** The index of the catalog it filters, such as `Subject`. */
  field?: string;
  /** The `id` of its facet type, such as `checkboxFacet`. */
  type?: string;
  /** Whether the visitor can choose several values. */
  multiple?: boolean;
  visibility?: SearchFacetVisibility;
  /** The settings that its type adds. */
  [x: string]: unknown;
}

export interface SearchBlockFormData extends BaseBlockFormData {
  '@type': 'search';
  /** The layout: one of the block's variations. */
  variation?: string;
  headline?: string;
  /** The content the block searches. Without it, the whole site. */
  querystring?: QuerystringParameter;
  facetsTitle?: string;
  facets?: SearchFacetSettings[];
  /** The indexes that the visitor can sort by. */
  sortOnOptions?: string[];
  /** Default: `true`. */
  showTotalResults?: boolean;
  /** The Listing block's variation that shows the results. */
  listingBodyTemplate?: string;
  /** The Listing block's variations that the visitor can switch between. */
  availableViews?: string[];
  /** The results, which the server fills in. */
  items?: Brain[];
  /** The page of the results in `items`, given with them. */
  pagination?: ListingPagination;
  /** What the visitor searches for, which the server fills in. */
  search?: SearchBlockState;
}

/**
 * What the visitor chose in a filter: a list of values, the ends of a range
 * of dates (`YYYY-MM-DD`, or an empty string), or whether it's on.
 */
export type SearchFacetValue = string[] | SearchDateRange | boolean;

export interface SearchDateRange {
  from: string;
  to: string;
}

export interface SearchFacetOption {
  value: string;
  label: string;
}

/** A filter of a Search block, ready to show. */
export interface SearchFacet {
  /** The index it filters. */
  field: string;
  /** Its parameter in the address. */
  name: string;
  title: string;
  type: string;
  kind: SearchFacetType['kind'];
  multiple: boolean;
  visibility: SearchFacetVisibility;
  /** The values to choose from, in the order of the site. */
  options: SearchFacetOption[];
  value: SearchFacetValue;
  /** What the block stores, with the settings that its type adds. */
  settings?: SearchFacetSettings;
}

export interface SearchSortOption {
  /** The value in the address: the index, with a `-` before it if descending. */
  value: string;
  title: string;
  isDate: boolean;
}

/** A way to show the results: a variation of the Listing block. */
export interface SearchView {
  id: string;
  title: string;
}

/** What the visitor searches for in a Search block, from the address. */
export interface SearchBlockState {
  blockId: string;
  /** The path of the page the block is in. */
  path: string;
  /** The parameters of the block in the address. */
  names: { text: string; sort: string; view: string };
  /** The parameters in the address that aren't of this block. */
  otherParams: Array<[string, string]>;
  text: string;
  /** The chosen sort order, or an empty string for the default one. */
  sort: string;
  sortOptions: SearchSortOption[];
  /** The chosen view, or an empty string for the one of the block. */
  view: string;
  /** The views to switch between, first the one of the block, or none. */
  views: SearchView[];
  facets: SearchFacet[];
  /** The search failed: that there are no items says nothing. */
  failed?: boolean;
}

/**
 * A type of filter for the Search block. Register yours in
 * `config.blocks.blocksConfig.search.extensions.facetWidgets.types`.
 */
export interface SearchFacetType {
  id: string;
  title: string;
  isDefault?: boolean;
  /**
   * What the visitor chooses, which decides how the filter is in the address
   * and how it narrows the search: some values, a range of dates, or yes.
   */
  kind: 'values' | 'dateRange' | 'boolean';
  /** Renders the fields, inside the `fieldset` of the filter. */
  template: React.ComponentType<SearchFacetTemplateProps>;
  /**
   * Adds the settings of the type to the form of a filter. It gets a schema
   * without fields, and the filter as `formData`. The template finds them in
   * `facet.settings`.
   */
  schemaEnhancer?: (args: {
    schema: JSONSchema;
    formData: SearchFacetSettings;
    t: (key: string, options?: Record<string, unknown>) => string;
  }) => JSONSchema;
}

/** The props of the `template` of a type of filter. */
export interface SearchFacetTemplateProps {
  facet: SearchFacet;
  value: SearchFacetValue;
  onChange: (value: SearchFacetValue) => void;
  /** The `id` of the form, for the `form` attribute of the fields. */
  formId: string;
}

/** The props of the `template` of a layout of the Search block. */
export interface SearchLayoutProps {
  /** The search field and its button. */
  form: React.ReactNode;
  /** The filters, as a list or as a row of menus, or nothing without any. */
  renderFilters: (placement: 'side' | 'top') => React.ReactNode;
  /** The chosen filters, the count, the sort order, and the results. */
  results: React.ReactNode;
}

// This type must be removed once each block will have been properly typed
export type DummyBlockFormData = BaseBlockFormData<AvailableBlocks>;

export type BlocksFormData =
  ListingBlockFormData | SearchBlockFormData | DummyBlockFormData;

export interface BlockViewProps {
  blocksConfig: BlocksConfigData;
  content: Content; // WTF? Drilled down by withBlockExtensions?
  data: BlocksFormData;
  extensions: {}; // Needs to be defined
  id: string;
  location: Location;
  history: History;
  intl: IntlShape;
  metadata?: Content;
  properties: Content;
  token: string; // Drilled down by withBlockExtensions?
  variation: BlockExtension;
  path: string;
  className: string;
  style: Record<`--${string}`, string>;
  isEditMode?: boolean;
}

type SearchMetadataResultItem = Record<string, any>;

export interface BlockEditProps {
  allowedBlocks: string[];
  block: string;
  blockNode: React.ReactNode; // This is a ref in fact, needs to be typed well
  blocksConfig: BlocksConfigData;
  closeObjectBrowser: () => void;
  contentType: string;
  data: BlocksFormData;
  detached: boolean;
  editable: boolean;
  extensions: {}; // Needs to be defined
  formDescription: string;
  formTitle: string;
  handleKeyDown: (
    e: React.KeyboardEvent<HTMLInputElement>,
    index: number,
    block: string,
    node: React.ReactNode, // this is in fact a ref
    options: {
      disableEnter: boolean;
      disableArrowUp: boolean;
      disableArrowDown: boolean;
    },
  ) => void;
  id: string;
  index: number;
  intl: IntlShape;
  isObjectBrowserOpen: boolean;
  manage: boolean;
  metadata: Content;
  multiSelected: boolean;
  navRoot: Content;
  onAddBlock: (type: string, index: number) => string;
  onChangeBlock: (id: string, newData: any) => void;
  // `setBlock` is part of Plone Aurora's API but not used in Volto
  // Should we move it to @plone/registry (as decided with @pnicolli during the Salamina Sprint 2025)
  setBlock: (value: any) => void;
  onChangeField: (id: string, newData: any) => void;
  onChangeFormData: (newFormData: any) => void; // Not really FormData, the `data` inside the blocks settings
  onDeleteBlock: (id: string, selectPrev: boolean) => void;
  onFocusNextBlock: (
    currentBlock: string,
    blockNode: React.ReactNode,
    isMultipleSelection: boolean,
  ) => void;
  onFocusPreviousBlock: (
    currentBlock: string,
    blockNode: React.ReactNode,
    isMultipleSelection: boolean,
  ) => void;
  onInsertBlock: (id: string, value: any, current: any) => string; // Not sure what current is
  onMoveBlock: (dragIndex: number, hoverIndex: number) => void;
  onMutateBlock: (id: string, value: any) => void;
  onSelectBlock: (
    id: string,
    isMultipleSelection: boolean,
    event: React.KeyboardEvent<HTMLInputElement>,
  ) => void;
  openObjectBrowser: (options: {
    mode: 'image' | 'link' | 'multiple';
    onSelectItem: (
      url: string,
      item: Content | SearchMetadataResultItem,
    ) => void;
    dataName: string;
    overlay: boolean;
    propDataName: string;
    searchableTypes: string[];
    selectableTypes: string[];
    maximumSelectionSize: number;
    currentPath: string;
  }) => void;
  pathname: string;
  properties: Content;
  selected: boolean;
  setSidebarTab: boolean | 0 | 1;
  showBlockChooser: boolean;
  showRestricted: boolean;
  type: string;
  variation: BlockExtension;
  path: string;
  className: string;
  style: Record<`--${string}`, string>;
  content: Content;
  history: History;
  location: Location;
  token: string;
  errors: Record<string, Array<string>>;
  blocksErrors: Record<string, Record<string, Array<string>>>;
}

export type StyleDefinition =
  | {
      name: string;
      label: string;
      style: Record<`--${string}`, string>;
    }
  | {
      name: string;
      label: string;
      style: undefined;
    };

export interface BlockSchemaProps {
  props: BlockEditProps;
  intl: IntlShape;
}

export * from './objectBrowser';
