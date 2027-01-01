import type { TElement, Value } from 'platejs';
import { KEYS } from 'platejs';

import {
  ACCORDION_KEY,
  ACCORDION_PANEL_CONTENT_KEY,
  ACCORDION_PANEL_KEY,
  ACCORDION_PANEL_TITLE_KEY,
} from '../components/editor/plugins/accordion/types';
import {
  GRID_COLUMN_KEY,
  GRID_KEY,
} from '../components/editor/plugins/grid/types';

/** The `@type` of the blocks of Volto that become Plate.js nodes. */
export const VOLTO_GRID_BLOCK_TYPE = 'gridBlock';
export const VOLTO_TABLE_BLOCK_TYPE = 'slateTable';
export const VOLTO_TOC_BLOCK_TYPE = 'toc';
export const VOLTO_DESCRIPTION_BLOCK_TYPE = 'description';
/** The `@type` of the block of the `@eeacms/volto-accordion-block` add-on. */
export const VOLTO_ACCORDION_BLOCK_TYPE = 'accordion';

type BlockData = Record<string, unknown>;

/** Converts a block inside a container, with the migrations of the page. */
export type MigrateInnerBlock = (block: BlockData, blockId: string) => Value;

const isRecord = (value: unknown): value is BlockData =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const asText = (value: unknown) =>
  typeof value === 'string' ? value.trim() : '';

const paragraph = (text = '', marks: BlockData = {}): TElement => ({
  type: KEYS.p,
  children: [{ text, ...marks }],
});

const withFallback = (nodes: Value): Value =>
  nodes.length > 0 ? nodes : [paragraph()];

/** The theme of a block, stored in the same field in Volto and Aurora. */
const themeOf = (block: BlockData) =>
  typeof block.theme === 'string' && block.theme ? { theme: block.theme } : {};

/**
 * Gives the theme of a block to the nodes made from it: each one is a block of
 * its own, and neighbors with the same theme look like one.
 */
export const withThemeOf = (block: BlockData, nodes: Value): Value =>
  nodes.map((node) => ({ ...node, ...themeOf(block) }));

/**
 * Converts a text block of Volto, or another block with its text in `value`,
 * to its nodes. Each one gets the theme of the block. Returns `[]` for a block
 * without text.
 */
export const migrateVoltoTextBlock = (block: BlockData): Value =>
  Array.isArray(block.value) ? withThemeOf(block, block.value) : [];

/** The blocks of a Volto container, in the order of its layout. */
const getInnerBlocks = (container: BlockData): [string, BlockData][] => {
  const { blocks, blocks_layout: layout } = container;
  if (!isRecord(blocks) || !isRecord(layout) || !Array.isArray(layout.items)) {
    return [];
  }
  return layout.items.flatMap((id): [string, BlockData][] => {
    const block = typeof id === 'string' ? blocks[id] : undefined;
    return isRecord(block) ? [[id, block]] : [];
  });
};

/**
 * Converts Volto's grid to a Plate `grid` node, with a column of the same
 * width for each block. Returns `[]` for a grid without columns.
 */
export const migrateVoltoGridBlock = (
  block: BlockData,
  blockId: string,
  migrateBlock: MigrateInnerBlock,
): Value => {
  if (block['@type'] !== VOLTO_GRID_BLOCK_TYPE) return [];

  const columns = getInnerBlocks(block);
  if (columns.length === 0) return [];

  const headline = asText(block.headline);
  return [
    {
      type: GRID_KEY,
      id: blockId,
      ...(headline ? { headline } : {}),
      ...themeOf(block),
      gap: 'm',
      stack: true,
      children: columns.map(([id, inner]) => ({
        type: GRID_COLUMN_KEY,
        // Not the ID of the block, which its node keeps.
        id: `${id}-column`,
        size: 1,
        children: withFallback(migrateBlock(inner, id)),
      })),
    },
  ];
};

/** The blocks of a table cell: text without a block gets a paragraph. */
const migrateCellValue = (value: unknown): Value => {
  if (!Array.isArray(value) || value.length === 0) return [paragraph()];
  const isInline = value.some((node) => isRecord(node) && 'text' in node);
  return isInline ? [{ type: KEYS.p, children: value }] : value;
};

/**
 * Converts Volto's table to a Plate `table` node. As in Volto's view, the
 * first row is the header, whatever the type of its cells, and it isn't shown
 * if the table hides its headers. The Plate table has no equivalent for the
 * `fixed`, `compact`, `basic`, `celled`, `inverted`, `striped` and `sortable`
 * settings, so they are dropped. Returns `[]` for a table without rows to
 * show.
 */
export const migrateVoltoTableBlock = (block: BlockData): Value => {
  if (block['@type'] !== VOLTO_TABLE_BLOCK_TYPE) return [];

  const table = isRecord(block.table) ? block.table : {};
  const rows = Array.isArray(table.rows) ? table.rows : [];
  const children = rows.flatMap((row, index): TElement[] => {
    const isHeader = index === 0;
    if (isHeader && table.hideHeaders) return [];
    if (!isRecord(row) || !Array.isArray(row.cells) || !row.cells.length) {
      return [];
    }
    return [
      {
        type: KEYS.tr,
        children: row.cells.map((cell) => ({
          type: isHeader ? KEYS.th : KEYS.td,
          children: migrateCellValue(isRecord(cell) ? cell.value : undefined),
        })),
      },
    ];
  });

  return children.length > 0
    ? [{ type: KEYS.table, ...themeOf(block), children }]
    : [];
};

/**
 * Converts Volto's table of contents to a Plate `toc` node. Its title goes
 * above as a paragraph in bold: a heading would be an entry of the table of
 * contents. The node lists all the headings of the page, so the `levels`,
 * `ordered`, `sticky` and `variation` settings are dropped.
 */
export const migrateVoltoTocBlock = (block: BlockData): Value => {
  if (block['@type'] !== VOLTO_TOC_BLOCK_TYPE) return [];

  const title = block.hide_title ? '' : asText(block.title);
  return withThemeOf(block, [
    ...(title ? [paragraph(title, { bold: true })] : []),
    { type: KEYS.toc, children: [{ text: '' }] },
  ]);
};

/**
 * Converts Volto's description block, which shows the description of the
 * content, to a paragraph with its text. Returns `[]` without a description.
 */
export const migrateVoltoDescriptionBlock = (
  block: BlockData,
  description: unknown,
): Value => {
  if (block['@type'] !== VOLTO_DESCRIPTION_BLOCK_TYPE) return [];

  const text = asText(description);
  return text ? withThemeOf(block, [paragraph(text)]) : [];
};

/** Tells the add-on's block from another block with the same `@type`. */
export const isVoltoAccordionBlock = (block: BlockData) =>
  block['@type'] === VOLTO_ACCORDION_BLOCK_TYPE &&
  isRecord(block.data) &&
  isRecord(block.data.blocks);

/**
 * Converts a block of the `@eeacms/volto-accordion-block` add-on to a Plate
 * `accordion` node, with its panels in `data`. Its headline goes above as a
 * heading. As in the add-on, the settings that aren't stored have their
 * default: several panels can be open, and all start closed; if they don't,
 * the first one starts open.
 *
 * Panels without a title and content are left out. The accordion has no
 * equivalent for the `title_size`, `right_arrows`, `filtering` and
 * `styles.theme` settings, nor shows the block's `title`, as the add-on.
 *
 * Returns `[]` for an accordion without panels.
 */
export const migrateVoltoAccordionBlock = (
  block: BlockData,
  blockId: string,
  migrateBlock: MigrateInnerBlock,
): Value => {
  if (!isVoltoAccordionBlock(block)) return [];

  const panels = getInnerBlocks(block.data as BlockData).flatMap(
    ([id, panel]) => {
      const title = asText(panel.title);
      const blocks = getInnerBlocks(panel).flatMap(([innerId, inner]) =>
        migrateBlock(inner, innerId),
      );
      return title || blocks.length > 0 ? [{ id, title, blocks }] : [];
    },
  );
  if (panels.length === 0) return [];

  const headline = asText(block.headline);
  return withThemeOf(block, [
    ...(headline ? [{ type: KEYS.h2, children: [{ text: headline }] }] : []),
    {
      type: ACCORDION_KEY,
      id: blockId,
      exclusive: block.non_exclusive === false,
      children: panels.map(({ id, title, blocks }, index) => ({
        type: ACCORDION_PANEL_KEY,
        id,
        startOpen: index === 0 && block.collapsed === false,
        anchor: '',
        children: [
          { type: ACCORDION_PANEL_TITLE_KEY, children: [{ text: title }] },
          {
            type: ACCORDION_PANEL_CONTENT_KEY,
            children: withFallback(blocks),
          },
        ],
      })),
    },
  ]);
};
