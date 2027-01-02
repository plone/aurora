import type { Content } from '../content';
import type {
  BlockViewProps,
  BlockEditProps,
  BlocksFormData,
  SearchFacetType,
} from '../blocks';
import type { IntlShape } from '../i18n';
import { User } from '../services';
import { StyleDefinition } from '../blocks';

export interface BlocksConfig {
  blocksConfig: BlocksConfigData;
  plateBlocksConfig: PlateBlocksConfigData;
  /**
   * The sections of the block chooser, in their order. A block's `group` is
   * the `id` of its section. `mostUsed` is the one of the blocks with
   * `mostUsed: true`. In Plone Aurora, a `title` can be a message to translate.
   */
  groupBlocksOrder: Array<{
    id: string;
    title: string | { id: string; defaultMessage?: string };
  }>;
  /**
   * The order of the blocks in the block chooser and the "/" menu of Plone
   * Aurora, inside each of their sections. It has the types of the blocks:
   * the ids of `blocksConfig`, and the types of the Plate.js blocks, such as
   * `p` or `grid`. The blocks it doesn't list go last.
   */
  blocksOrder?: string[];
  requiredBlocks: string[];
  /**
   * The blocks a new item starts with, by content type.
   *
   * - In Volto, a list of block types, or of block data with `@type`.
   * - In Plone Aurora, a Plate document: the nodes of the `main` region, with
   *   Plone blocks as `ploneBlock` nodes. A default with a `main` region, in
   *   the `blocks` field of the content type's schema, wins over it.
   */
  initialBlocks: Record<string, InitialBlocks>;
  /**
   * Where the editor of a new item places the cursor, by content type: the
   * first node of the initial value whose type is this name (such as `title`),
   * or else the first `ploneBlock` node whose block has this `@type`. Without
   * an entry, the editor keeps its default.
   */
  initialBlocksFocus: Record<string, string>;
  alignments?: StyleDefinition[];
  sizes?: StyleDefinition[];
  themes: StyleDefinition[];
  widths: StyleDefinition[];
}

/**
 * A Plate document: the top-level nodes of the `main` region. Each node is an
 * element with `children`, such as `title`, `p` or `ploneBlock`, whose
 * `children` hold text leaves (`{ text }`) or nested elements.
 */
export type PlateDocument = PlateElement[];

/**
 * The initial blocks in Volto's shape: block types, or block data with `@type`.
 * Plone Aurora doesn't read it.
 */
export type VoltoInitialBlocks =
  string[] | Array<{ '@type': string } & Record<string, any>>;

/** The blocks a new item starts with, in the shape that the app reads. */
export type InitialBlocks = PlateDocument | VoltoInitialBlocks;

/** An element of a Plate document. */
export interface PlateElement {
  type: string;
  children: Array<PlateElement | PlateText>;
  [key: string]: unknown;
}

/** A text leaf of a Plate document. */
export interface PlateText {
  text: string;
  [key: string]: unknown;
}

export interface BlocksConfigData {
  [key: string]: BlockConfigBase;
  title: BlockConfigBase;
  description: BlockConfigBase;
  slate: SlateBlock;
  text: BlockConfigBase;
  image: BlockConfigBase;
  leadimage: BlockConfigBase;
  listing: BlockConfigBase;
  video: BlockConfigBase;
  toc: BlockConfigBase;
  maps: BlockConfigBase;
  html: BlockConfigBase;
  table: BlockConfigBase;
  search: BlockConfigBase;
  gridBlock: BlockConfigBase;
  teaser: BlockConfigBase;
}

export interface PlateBlocksConfigData {
  [key: string]: PlateBlockConfigBase;
}

export type AvailableBlocks = Extract<keyof BlocksConfigData, string>;

export type BlockSchemaArgs = {
  formData?: BlocksFormData;
  intl?: IntlShape;
  props?: BlockEditProps;
  data?: BlocksFormData;
};

/** The props of a block's `settingsActions`. */
export interface BlockSettingsActionsProps {
  /** The data of the selected block. */
  data: BlocksFormData;
  /** Replaces the data of the selected block. */
  onChangeBlock: (data: BlocksFormData) => void;
}

export interface BlockConfigBase {
  /**
   * The programmatic id of the block
   */
  id: string;
  /**
   * // The display name of the block (translatable)
   */
  title: string;
  /**
   * The icon used in the block chooser
   */
  icon: string | React.ComponentType<any>;
  /**
   * The section of the block in the chooser: the `id` of an entry of
   * `config.blocks.groupBlocksOrder`. In Plone Aurora, a block without one, or
   * with one that isn't there, is in `common`.
   */
  group: string;
  /**
   * The category of the block
   */
  category?: string;
  /**
   * The model of the block
   */
  blockModel?: number;
  /**
   * The view mode component
   */
  view?: React.ComponentType<BlockViewProps>;
  /**
   * The edit mode component
   */
  edit?: React.ComponentType<BlockEditProps>;
  /**
   * The group (blocks can be grouped, displayed in the chooser)
   */
  schema?: object;
  /**
   * The group of the block
   */
  blockSchema: JSONSchema | ((args?: BlockSchemaArgs) => JSONSchema);
  dataAdapter?: ({
    block,
    data,
    id,
    onChangeBlock,
    value,
  }: {
    block: string;
    data: BlocksFormData;
    id: string;
    onChangeBlock: (id: string, newData: any) => void;
    value: any;
  }) => void;
  /**
   * Actions of the block that its settings show below the form, such as the
   * teaser's refresh from its target. The CMS UI renders this component in
   * the sidebar while the block is selected. Render them with the
   * `SettingsActions` and `SettingsAction` of `@plone/plate`, as the
   * container blocks' actions are.
   */
  settingsActions?: React.ComponentType<BlockSettingsActionsProps>;
  /**
   * The block's own definitions of its style fields, by field name. They
   * win over the registry's `styleFieldDefinition` utility of the same
   * name, so a block can give a shared field name, such as `align`, its own
   * values: the teaser's `align` places its image, with no float.
   */
  styleDefinitions?: Record<string, readonly StyleDefinition[]>;
  /**
   * If the block is restricted, it won't show in the chooser.
   * The function signature is `({properties, block, navRoot, contentType})` where
   * `properties` is the current object data and `block` is the block being evaluated
   * in `BlockChooser`, `navRoot` is the nearest navigation root object and
   * `contentType` is the current content type.
   */
  restricted:
    | ((args: {
        properties: Content;
        block: BlockConfigBase; // TODO: This has to be extendable
        navRoot: Content;
        contentType: string;
        user: User;
      }) => boolean)
    | boolean;

  /**
   * Whether the block is in the "Most used" group, at the top of the chooser
   */
  mostUsed: boolean;
  /**
   * Set this to true if the block manages its own focus
   */
  blockHasOwnFocusManagement?: boolean;
  /**
   * The sidebar tab you want to be selected when selecting the block
   */
  sidebarTab: boolean | 0 | 1;
  /**
   * Changes the block's schema, `({ schema, formData, ... }) => schema`, in
   * its settings and for its style fields. It can be at block level, where it
   * always applies, at a variation level, where it applies first while the
   * variation is selected, or both. To add one to a block that may have its
   * own, compose them with `composeSchema`, of `@plone/helpers`.
   */
  schemaEnhancer?: (args: SchemaEnhancerArgs) => JSONSchema;
  /**
   * The variations of the block, with the stock one as the default
   * (`isDefault`). With more than one, the block's settings have a
   * "Variation" field. The `view` and the `edit` of the block get the
   * selected one as `variation`, and render its `template`.
   */
  variations?: BlockExtension[];
  /**
   * A block can define extensions that enhance the default stock block
   */
  // TODO: Improve extensions shape
  extensions?: {
    /** The types of filters of the Search block. */
    facetWidgets?: { types: SearchFacetType[]; [key: string]: any };
    [id: string]: any;
  };
  blocksConfig?: Partial<BlocksConfigData>;
  defaultBlockWidth?: string;
  /**
   * Whether the block offers a Theme, one of `config.blocks.themes`, in its
   * settings. Default: `true`, in Plone Aurora.
   */
  blockThemes?: boolean;
  /**
   * Tailors the block's documentation returned by the `@blocks-schema`
   * endpoint. The documentation itself is a `*.block.md` file next to the
   * block; this function receives its Markdown and returns the text to use.
   * Only needed for special cases.
   */
  docs?: (args: BlockDocsArgs) => string;
  /**
   * Returns the `sizes` attribute for the images the block renders, so the
   * browser can pick a scale from the `srcset` that fits the image's real
   * rendered width. Blocks with images call it from their view.
   */
  getSizes?: (args: BlockGetSizesArgs) => string | undefined;
}

export type BlockGetSizesArgs = {
  /** The block's data. */
  data: BlocksFormData;
  /**
   * The share of the content area's width that the column the block renders
   * in takes, between 0 and 1. It is 1 outside any column.
   */
  columnWidth?: number;
};

export type BlockDocsArgs = {
  blockConfig: BlockConfigBase;
  intl?: IntlShape;
  /**
   * The Markdown of the block's `*.block.md` file, with its placeholders
   * filled in, or an empty string if there is none.
   */
  markdown: string;
};

export interface PlateBlockConfigBase {
  category?: string;
  /**
   * The section of the block in the chooser: the `id` of an entry of
   * `config.blocks.groupBlocksOrder`. Default: `common`.
   */
  group?: string;
  /**
   * Whether the block is in the "Most used" group, at the top of the chooser.
   */
  mostUsed?: boolean;
  blockWidth?: BlockWidthConfig;
  /**
   * Whether the block offers a Theme, one of `config.blocks.themes`.
   * Default: `true`.
   */
  blockThemes?: boolean;
  /**
   * Changes the block's settings schema, its plugin's `schema` option, in the
   * editor and for its style fields in the published page. `formData` is the
   * Plate.js element. To add one to a block that may have its own, compose
   * them with `composeSchema`, of `@plone/helpers`.
   */
  schemaEnhancer?: (args: SchemaEnhancerArgs) => JSONSchema;
}

export interface BlockWidthConfig {
  defaultWidth?: string;
  widths?: readonly string[];
}

export type SchemaEnhancerArgs = {
  schema: JSONSchema;
  formData?: BlocksFormData;
  intl?: IntlShape;
  navRoot?: Content;
  contentType?: string;
  /**
   * Translates a message, in the editor of Plone Aurora, which gives it
   * instead of `intl`. It isn't given on the server.
   */
  t?: (key: string, options?: Record<string, unknown>) => string;
};

export interface BlockExtension {
  id: string;
  isDefault?: boolean;
  title: string;
  /**
   * Renders the block, or a part of it, while this variation is selected. The
   * block decides which part, and the props it passes.
   */
  template?: React.ComponentType<any>;
  render?: React.ComponentType<any>;
  view?: React.ComponentType<any>;
  fullobjects?: boolean;
  /**
   * Enhances the block's schema while this variation is selected. It's
   * applied before the block's own `schemaEnhancer`.
   */
  schemaEnhancer?: (args: SchemaEnhancerArgs) => JSONSchema;
}

export interface SlateBlock extends BlockConfigBase {
  /**
   * Returns true if the provided block data represents a value for the current block.
   * Required for alternate default block types implementations.
   */
  blockHasValue: (data: BlockConfigBase) => boolean;
  /**
   *
   */
  tocEntry: (block: BlockConfigBase) => object;
}

export interface ContainerBlock extends BlockConfigBase {
  /**
   * A custom `EditBlockWrapper` component to use by the container
   */
  EditBlockWrapper: React.ComponentType;
  /**
   * A custom `TemplateChooser` component to use by the container
   */
  TemplateChooser: React.ComponentType;
  /**
   * The available templates for the TemplateChooser generator
   */
  templates: (type: string) => (intl: IntlShape) => TemplateDefaultBlocksData;
  /**
   * Maximum number of blocks in the container
   */
  maxLength: number;
  /**
   * List of the `id`s of the allowed blocks in the container
   */
  allowedBlocks: string[];
}

// interface ExtendedObject extends ArbitraryObject {
//   baz: { someProp: string };
// }

// const myObject: ExtendedObject = {};

// // Add properties one by one
// myObject.foo = 'hello';
// myObject.bar = 42;
// myObject.baz = { someProp: 'someValue' };

export type JSONSchemaFieldsets = {
  id: string;
  title: string;
  fields: string[];
};

export type JSONSchema = {
  title: string;
  fieldsets: JSONSchemaFieldsets[];
  properties: Record<string, any>;
  required: string[];
};

export interface BlocksDataBlocks {
  '@type': string;
  styles?: any;
}

type BlocksDataBlocksType = BlocksDataBlocks & Record<string, any>;

export type BlocksData = {
  blocks: Record<string, BlocksDataBlocksType>;
  blocks_layout: {
    items: string[];
  };
};

export interface TemplateDefaultBlocksData {
  image: string;
  id: string;
  title: string;
  blocksData: BlocksData;
}
