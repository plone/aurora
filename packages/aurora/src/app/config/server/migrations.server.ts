import config from '@plone/registry';
import {
  applySchemaEnhancer,
  getStyleFieldsFromBlockSchema,
  PLONE_BLOCK_TYPE,
} from '@plone/helpers';
import type { Value } from '@plone/plate/components/editor';
import type { BlockConfigBase, BlocksFormData } from '@plone/types';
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

const getMigratedPloneBlockWidth = (block: Record<string, unknown>) => {
  const blockType = block['@type'];

  if (typeof blockType !== 'string') {
    return DEFAULT_BLOCK_WIDTH;
  }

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

  return (
    styleFields.blockWidth?.defaultValue ??
    blockConfig?.defaultBlockWidth ??
    DEFAULT_BLOCK_WIDTH
  );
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
              blockWidth: getMigratedPloneBlockWidth(block),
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
