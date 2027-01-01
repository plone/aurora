import config from '@plone/registry';
import {
  applySchemaEnhancer,
  getStyleFieldDefinitionsFromRegistry,
  getStyleFieldsFromBlockSchema,
  PLONE_BLOCK_TYPE,
  resolveStyleFields,
  type ResolveStyleDefinitions,
} from '@plone/helpers';
import type { Value } from '@plone/plate/components/editor';
import type {
  BlockConfigBase,
  BlocksFormData,
  StyleDefinition,
} from '@plone/types';
import {
  migrateLegacyBlockquotesInValue,
  migrateLegacyBoldInValue,
  migrateLegacyBlockWidthsInValue,
  migrateLegacyCodeInValue,
  migrateLegacyItalicInValue,
  migrateLegacyLinksInValueStatic,
  migrateLegacyListsInValue,
  migrateLegacyStrikethroughInValue,
  isVoltoAccordionBlock,
  isVoltoCodeBlock,
  migrateVoltoAccordionBlock,
  migrateVoltoCodeBlock,
  migrateVoltoDescriptionBlock,
  migrateVoltoGridBlock,
  migrateVoltoTableBlock,
  migrateVoltoTextBlock,
  migrateVoltoTocBlock,
  VOLTO_DESCRIPTION_BLOCK_TYPE,
  VOLTO_GRID_BLOCK_TYPE,
  VOLTO_TABLE_BLOCK_TYPE,
  VOLTO_TOC_BLOCK_TYPE,
} from '@plone/plate/migrations';
import {
  MAIN_REGION,
  PLATE_TYPE,
  SOMERSAULT_KEY,
} from '@plone/plate/constants';
import type {
  ContentMigrationArgs,
  SomersaultBlockMigrationArgs,
  SomersaultMigrationArgs,
} from '../types';
import { migrateContent } from './content-migrations.server';

const isRegisteredNativeBlock = (block: Record<string, unknown>) => {
  const blockType = block['@type'];
  if (typeof blockType !== 'string') return false;

  const blocksConfig = config.blocks?.blocksConfig as
    Record<string, unknown> | undefined;

  return Boolean(blocksConfig?.[blockType]);
};

/**
 * Registers the migration of a block of Volto, or of one of its add-ons, to
 * Plate.js nodes. If an add-on registers the block in `blocksConfig`, its
 * registration wins. A block without anything to show is left out.
 */
const registerVoltoBlockMigration = (
  name: string,
  matches: string | ((block: Record<string, unknown>) => boolean),
  migrate: (args: SomersaultBlockMigrationArgs) => Value,
) => {
  config.registerUtility({
    name,
    type: 'somersaultBlockMigration',
    method: (args: SomersaultBlockMigrationArgs) => {
      const isMatch =
        typeof matches === 'string'
          ? args.block['@type'] === matches
          : matches(args.block);
      if (!isMatch || isRegisteredNativeBlock(args.block)) return [];
      const nodes = migrate(args);
      return nodes.length > 0 ? nodes : null;
    },
  });
};

const DEFAULT_BLOCK_WIDTH = 'default';

const VOLTO_STYLE_SUFFIX = ':noprefix';

/**
 * The names of the CSS that volto-light-theme 6 and 7 stored instead of a
 * name, by custom property. An image could also store the CSS of its size.
 */
const VOLTO_STYLE_NAMES: Record<string, Record<string, string>> = {
  '--block-width': {
    'var(--narrow-container-width)': 'narrow',
    'var(--default-container-width)': 'default',
    'var(--layout-container-width)': 'layout',
    '100%': 'full',
  },
  '--block-alignment': {
    'var(--align-left)': 'left',
    'var(--align-center)': 'center',
    'var(--align-right)': 'right',
  },
};
const VOLTO_SIZE_NAMES: Record<string, string> = {
  'var(--size-small)': 's',
  'var(--size-medium)': 'm',
  'var(--size-large)': 'l',
};

/**
 * The name of a style value of volto-light-theme. CSS gets the name of the
 * style definition with the same CSS, such as a width that the site adds, or
 * the one that it had in volto-light-theme. Anything else stays as it is.
 */
const getVoltoStyleName = (
  value: unknown,
  definitions: readonly StyleDefinition[],
) => {
  if (typeof value === 'string') return VOLTO_SIZE_NAMES[value] ?? value;
  if (!value || typeof value !== 'object') return value;

  const css = value as Record<string, unknown>;
  const definition = definitions.find(({ style }) => {
    const entries = Object.entries(style ?? {});
    return (
      entries.length > 0 &&
      entries.every(([property, setting]) => css[property] === setting)
    );
  });
  if (definition) return definition.name;

  for (const [property, names] of Object.entries(VOLTO_STYLE_NAMES)) {
    const name = names[String(css[property])];
    if (name) return name;
  }
  return value;
};

/** The blocks of Volto whose alignment could also be a width. */
const VOLTO_MEDIA_BLOCK_TYPES = ['image', 'video', 'maps'];
const VOLTO_ALIGN_WIDTHS: Record<string, string> = {
  full: 'full',
  wide: 'default',
};

/**
 * The width of an image that floats, as in volto-light-theme 8: narrow, as the
 * text beside it, unless the image is large.
 */
const getVoltoFloatWidth = (
  blockType: string,
  align: string | undefined,
  size: string | undefined,
) => {
  if (blockType !== 'image' || (align !== 'left' && align !== 'right')) {
    return undefined;
  }
  return size === 'l' ? 'default' : 'narrow';
};

/**
 * The style fields of a registered block, such as its width, alignment and
 * size, to store at the top level of its node. volto-light-theme stores them
 * in `styles`, with a suffix: `styles['blockWidth:noprefix']`. Since version 8
 * it stores their names, and before, their CSS. A value that the block already
 * has where Aurora reads it wins, and one that the block doesn't offer is left
 * alone in `styles`.
 */
const getMigratedStyleFields = (block: Record<string, unknown>) => {
  const blockType = block['@type'] as string;
  const blocksConfig = config.blocks?.blocksConfig as
    Record<string, BlockConfigBase> | undefined;
  const blockConfig = blocksConfig?.[blockType];
  const styleFields = getStyleFieldsFromBlockSchema(
    blockConfig?.blockSchema && {
      // With its enhancers, as the editor reads its style fields.
      blockSchema: (args) =>
        applySchemaEnhancer({
          schema:
            typeof blockConfig.blockSchema === 'function'
              ? blockConfig.blockSchema(args)
              : blockConfig.blockSchema,
          formData: block as BlocksFormData,
          blocksConfig: { [blockType]: blockConfig },
        }),
    },
    block as BlocksFormData,
  );

  const defaultBlockWidth =
    styleFields.blockWidth?.defaultValue ??
    blockConfig?.defaultBlockWidth ??
    DEFAULT_BLOCK_WIDTH;
  // Every block has a width, also one without a field for it. Without the
  // defaults, only the values that the block offers are left.
  const fieldConfigs = Object.fromEntries(
    Object.entries({ blockWidth: {}, ...styleFields }).map(
      ([fieldName, fieldConfig]) => [
        fieldName,
        { ...fieldConfig, defaultValue: undefined },
      ],
    ),
  );
  const resolveDefinitions: ResolveStyleDefinitions = (fieldName, args) =>
    blockConfig?.styleDefinitions?.[fieldName] ??
    getStyleFieldDefinitionsFromRegistry(fieldName, args);
  const getKnownValues = (data: Record<string, unknown>) =>
    resolveStyleFields({ data, fieldConfigs, resolveDefinitions }).values;

  const styles = (block.styles ?? {}) as Record<string, unknown>;
  const current = getKnownValues(block);
  const fromVolto = getKnownValues({
    '@type': blockType,
    ...Object.fromEntries(
      Object.keys(fieldConfigs).map((fieldName) => [
        fieldName,
        getVoltoStyleName(
          styles[`${fieldName}${VOLTO_STYLE_SUFFIX}`],
          resolveDefinitions(fieldName, { data: block, blockType, fieldName }),
        ),
      ]),
    ),
  });
  const alignWidth = VOLTO_MEDIA_BLOCK_TYPES.includes(blockType)
    ? VOLTO_ALIGN_WIDTHS[String(block.align)]
    : undefined;
  const size = current.size ?? fromVolto.size;
  const converted = Object.keys(fromVolto);

  return {
    ...Object.fromEntries(
      Object.entries(fromVolto).filter(([fieldName]) => !current[fieldName]),
    ),
    blockWidth:
      current.blockWidth ??
      // Volto's older alignment field decides the width, whatever is stored.
      getVoltoFloatWidth(blockType, current.align, size) ??
      fromVolto.blockWidth ??
      getVoltoFloatWidth(blockType, fromVolto.align, size) ??
      alignWidth ??
      defaultBlockWidth,
    ...(converted.length > 0
      ? {
          styles: Object.fromEntries(
            Object.entries(styles).filter(
              ([key]) =>
                !converted.some(
                  (fieldName) => key === `${fieldName}${VOLTO_STYLE_SUFFIX}`,
                ),
            ),
          ),
        }
      : {}),
  };
};

/**
 * Renames the `__somersault__` block, stored before the page body became a
 * region, to the `main` region with the `plate` type. The editor saves the
 * whole `blocks` field, so a page keeps the new shape once it is edited.
 * If the content has both, `main` wins and the legacy block is dropped.
 *
 * Remove at Plone 7 final, see https://github.com/plone/aurora/issues/379.
 */
export const migrateSomersaultRegion = ({ content }: ContentMigrationArgs) => {
  const blocks = content.blocks as Record<string, unknown> | undefined;
  if (!blocks || !Object.hasOwn(blocks, SOMERSAULT_KEY)) return;

  const legacy = blocks[SOMERSAULT_KEY] as Record<string, unknown> | undefined;
  delete blocks[SOMERSAULT_KEY];
  // Regions stay out of `blocks_layout`, but some content lists the legacy
  // block there.
  const items = content.blocks_layout?.items;
  if (Array.isArray(items) && items.includes(SOMERSAULT_KEY)) {
    content.blocks_layout.items = items.filter((id) => id !== SOMERSAULT_KEY);
  }
  if (blocks[MAIN_REGION] || !legacy) return;

  blocks[MAIN_REGION] = { ...legacy, '@type': PLATE_TYPE };
};

export default function install() {
  // For content that doesn't come from the middleware, such as an old version
  // of a page: a route of another package can't import from this one.
  config.registerUtility({
    name: 'default',
    type: 'migrateContent',
    method: migrateContent,
  });

  config.registerUtility({
    name: 'contentMigrationSomersaultRegion',
    type: 'contentMigration',
    method: migrateSomersaultRegion,
  });

  config.registerUtility({
    name: 'somersaultBlockMigrationTitle',
    type: 'somersaultBlockMigration',
    method: ({ block, content }: SomersaultBlockMigrationArgs) =>
      block['@type'] === 'title'
        ? [
            {
              type: 'title',
              children: [
                {
                  text: typeof content.title === 'string' ? content.title : '',
                },
              ],
            },
          ]
        : [],
  });

  config.registerUtility({
    name: 'somersaultBlockMigrationLegacyValue',
    type: 'somersaultBlockMigration',
    method: ({ block }: SomersaultBlockMigrationArgs) => {
      const nodes = migrateVoltoTextBlock(block);
      if (nodes.length > 0) return nodes;
      // Volto stores new text blocks without a `value`, and the grid columns
      // to fill as `empty`: there's nothing to show.
      return block['@type'] === 'slate' || block['@type'] === 'empty'
        ? null
        : [];
    },
  });

  registerVoltoBlockMigration(
    'somersaultBlockMigrationVoltoCodeBlock',
    isVoltoCodeBlock,
    ({ block }) => migrateVoltoCodeBlock(block),
  );

  registerVoltoBlockMigration(
    'somersaultBlockMigrationDescription',
    VOLTO_DESCRIPTION_BLOCK_TYPE,
    ({ block, content }) =>
      migrateVoltoDescriptionBlock(block, content.description),
  );

  registerVoltoBlockMigration(
    'somersaultBlockMigrationVoltoTable',
    VOLTO_TABLE_BLOCK_TYPE,
    ({ block }) => migrateVoltoTableBlock(block),
  );

  registerVoltoBlockMigration(
    'somersaultBlockMigrationVoltoToc',
    VOLTO_TOC_BLOCK_TYPE,
    ({ block }) => migrateVoltoTocBlock(block),
  );

  registerVoltoBlockMigration(
    'somersaultBlockMigrationVoltoGrid',
    VOLTO_GRID_BLOCK_TYPE,
    ({ block, blockId, migrateBlock }) =>
      migrateVoltoGridBlock(block, blockId, migrateBlock),
  );

  registerVoltoBlockMigration(
    'somersaultBlockMigrationVoltoAccordion',
    isVoltoAccordionBlock,
    ({ block, blockId, migrateBlock }) =>
      migrateVoltoAccordionBlock(block, blockId, migrateBlock),
  );

  config.registerUtility({
    name: 'somersaultBlockMigrationUnknown',
    type: 'somersaultBlockMigration',
    method: ({ block, blockId }: SomersaultBlockMigrationArgs) =>
      isRegisteredNativeBlock(block) && !Array.isArray(block.value)
        ? [
            {
              // The block keeps its id, which the listing's page parameter
              // uses, as in Volto.
              id: blockId,
              ...block,
              ...getMigratedStyleFields(block),
              type: PLONE_BLOCK_TYPE,
              children: [{ text: '' }],
            },
          ]
        : [],
  });

  config.registerUtility({
    name: 'somersaultMigrationLegacyBold',
    type: 'somersaultMigration',
    method: ({ value }: SomersaultMigrationArgs) =>
      migrateLegacyBoldInValue(value),
  });

  config.registerUtility({
    name: 'somersaultMigrationLegacyItalic',
    type: 'somersaultMigration',
    method: ({ value }: SomersaultMigrationArgs) =>
      migrateLegacyItalicInValue(value),
  });

  config.registerUtility({
    name: 'somersaultMigrationLegacyStrikethrough',
    type: 'somersaultMigration',
    method: ({ value }: SomersaultMigrationArgs) =>
      migrateLegacyStrikethroughInValue(value),
  });

  config.registerUtility({
    name: 'somersaultMigrationLegacyCode',
    type: 'somersaultMigration',
    method: ({ value }: SomersaultMigrationArgs) =>
      migrateLegacyCodeInValue(value),
  });

  config.registerUtility({
    name: 'somersaultMigrationLegacyLinks',
    type: 'somersaultMigration',
    method: ({ value }: SomersaultMigrationArgs) =>
      migrateLegacyLinksInValueStatic(value),
  });

  config.registerUtility({
    name: 'somersaultMigrationLegacyLists',
    type: 'somersaultMigration',
    method: ({ value }: SomersaultMigrationArgs) =>
      migrateLegacyListsInValue(value),
  });

  config.registerUtility({
    name: 'somersaultMigrationLegacyBlockquotes',
    type: 'somersaultMigration',
    method: ({ value }: SomersaultMigrationArgs) =>
      migrateLegacyBlockquotesInValue(value),
  });

  config.registerUtility({
    name: 'somersaultMigrationBlockWidths',
    type: 'somersaultMigration',
    method: ({ value }: SomersaultMigrationArgs) =>
      migrateLegacyBlockWidthsInValue(value),
  });
}
