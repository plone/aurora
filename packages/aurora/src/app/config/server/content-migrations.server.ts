import { PLONE_BLOCK_TYPE } from '@plone/helpers';
import config from '@plone/registry';
import type { Value } from '@plone/plate/components/editor';
import type { Content } from '@plone/types';
import '../types';
import { MAIN_REGION, PLATE_TYPE } from '@plone/plate/constants';

type SomersaultValue = Value;

const HEADING = /^(title|h[1-6])$/;

/**
 * Gives an ID to the headings of a block that have none, since the table of
 * contents leads to a heading by its ID. It comes from the ID of the block, so
 * it's the same on every request until the page is edited.
 */
const withHeadingIds = (
  nodes: SomersaultValue,
  blockId: string,
): SomersaultValue =>
  nodes.map((node, index) =>
    HEADING.test(node.type) && !node.id
      ? { ...node, id: nodes.length === 1 ? blockId : `${blockId}-${index}` }
      : node,
  );

const createSomersaultValue = (content: Content): SomersaultValue => {
  const orderedBlockIds = Array.isArray(content.blocks_layout?.items)
    ? content.blocks_layout.items
    : [];
  const somersaultBlockMigrations = config.getUtilities({
    type: 'somersaultBlockMigration',
  });

  const migrateBlock = (
    block: Record<string, unknown>,
    blockId: string,
  ): SomersaultValue => {
    const results = somersaultBlockMigrations.map((utility) =>
      utility.method({ block, blockId, content, migrateBlock }),
    );
    const nodes = results.flatMap((result) => result ?? []);
    const isHandled = nodes.length > 0 || results.includes(null);

    // A block that no migration handles, such as one of an add-on that isn't
    // installed, stays in the page with its data: the editor shows it as an
    // unknown block, and it works again once the block is registered.
    return isHandled || typeof block['@type'] !== 'string'
      ? withHeadingIds(nodes, blockId)
      : [
          {
            id: blockId,
            ...block,
            blockWidth: 'default',
            type: PLONE_BLOCK_TYPE,
            children: [{ text: '' }],
          },
        ];
  };

  return orderedBlockIds.flatMap((blockId) => {
    const block = content.blocks?.[blockId] as
      Record<string, unknown> | undefined;
    return block ? migrateBlock(block, blockId) : [];
  });
};

/**
 * Brings content to the shape the editor and the renderer expect, in place.
 *
 * 1. The `contentMigration` utilities run first, in registration order, over
 *    the whole content. They upgrade content stored in an older shape, for
 *    example the `__somersault__` block, which becomes the `main` region.
 * 2. If the content has no `main` region yet, it is built from the legacy
 *    blocks by the `somersaultBlockMigration` utilities, then normalized by
 *    the `somersaultMigration` utilities. A block that no utility handles is
 *    kept, as an unknown block.
 *
 * Returns the same, mutated, content object.
 */
export const migrateContent = (content: Content) => {
  const contentMigrations = config.getUtilities({
    type: 'contentMigration',
  });
  for (const utility of contentMigrations) {
    utility.method({ content });
  }

  if (content.blocks?.[MAIN_REGION]) return content;
  if (!content.blocks || !Array.isArray(content.blocks_layout?.items)) {
    return content;
  }

  const somersaultMigrations = config.getUtilities({
    type: 'somersaultMigration',
  });

  const initialValue = createSomersaultValue(content);
  const migratedValue = somersaultMigrations.reduce<SomersaultValue>(
    (value, utility) =>
      utility.method({
        content,
        value,
      }) as SomersaultValue,
    initialValue,
  );

  content.blocks[MAIN_REGION] = {
    '@type': PLATE_TYPE,
    value: migratedValue,
  } as (typeof content.blocks)[string];

  return content;
};
