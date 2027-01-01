import config from '@plone/registry';
import { PLONE_BLOCK_TYPE } from '@plone/helpers';
import type { Value } from '@plone/plate/components/editor';
import {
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
import type { SomersaultBlockMigrationArgs } from '../../types';
import { getMigratedStyleFields } from './style-fields.server';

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

/**
 * The migrations of each block to Plate.js nodes, which assemble the value of
 * the main region.
 */
export default function install() {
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
}
