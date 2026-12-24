import type { Content } from '../content';
import type {
  AvailableBlocks,
  BlockExtension,
  BlocksConfigData,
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

// This type must be removed once each block will have been properly typed
export type DummyBlockFormData = BaseBlockFormData<AvailableBlocks>;

export type BlocksFormData = ListingBlockFormData | DummyBlockFormData;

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
