/**
 * A table that arrives in the editor as a whole (pasted HTML from a
 * spreadsheet or a web page, markdown, a .docx) gets a wider step when it
 * has many columns: 6 or more columns are "Medium" (`medium`), 8 or more
 * "Wide" (`layout`), 10 or more "Full width" (`full`). From six columns on, a
 * table is cramped in the text column (every column is at least 120px wide).
 * When the block width config doesn't allow a step for tables, the next
 * narrower one it allows is taken.
 *
 * Every paste goes through `insertFragment` (Plate's parsers insert the
 * deserialized fragment with it), so this is the one place for all paste
 * paths. Only top-level tables without a `blockWidth` are stamped, and only
 * when the paste lands at the top level of the page: a table pasted into a
 * container, such as a column, fills it, so a width would only be stored. (A
 * callout holds text, not blocks: a table pasted into it splits the callout
 * and lands on the page, so it is stamped like any other. A table pasted
 * into a table cell is merged into that table by Plate.) A table copied
 * inside the editor keeps the width it had. A table inserted from the slash
 * menu or the toolbar (`insertNodes`) stays in the reading column, and adding
 * columns to a table never changes its width: that would override an
 * editor's choice.
 */
import type { TElement } from 'platejs';
import { createSlatePlugin, ElementApi, KEYS } from 'platejs';

import { BLOCK_WIDTH_KEY, getBlockWidthConfig } from '../block-width-plugin';

/** From this many columns on, a pasted table is "Medium". */
export const MEDIUM_FROM_COLUMNS = 6;

/** From this many columns on, a pasted table is "Wide". */
export const WIDE_FROM_COLUMNS = 8;

/** From this many columns on, a pasted table is "Full width". */
export const FULL_FROM_COLUMNS = 10;

/**
 * The width steps of a table, narrowest first: values of its `blockWidth`.
 * `medium` exists for tables only, the others are block widths.
 */
export const TABLE_WIDTH_STEPS = [
  'default',
  'medium',
  'layout',
  'full',
] as const;
export type TableWidth = (typeof TABLE_WIDTH_STEPS)[number];

/** The steps among the `widths` the block width config allows for tables. */
export const allowedTableWidths = (widths: readonly string[]): TableWidth[] =>
  TABLE_WIDTH_STEPS.filter((step) => widths.includes(step));

/**
 * The width step for a table with `columns` columns: the widest one of
 * `allowed` that is not wider than the column count asks for.
 */
export function widthForColumnCount(
  columns: number,
  allowed: readonly TableWidth[] = TABLE_WIDTH_STEPS,
): TableWidth {
  const wanted =
    columns >= FULL_FROM_COLUMNS
      ? 'full'
      : columns >= WIDE_FROM_COLUMNS
        ? 'layout'
        : columns >= MEDIUM_FROM_COLUMNS
          ? 'medium'
          : 'default';
  return (
    TABLE_WIDTH_STEPS.slice(0, TABLE_WIDTH_STEPS.indexOf(wanted) + 1)
      .reverse()
      .find((step) => allowed.includes(step)) ?? 'default'
  );
}

/** The number of columns of a table: its widest row, merged cells counted. */
export function columnCount(table: TElement): number {
  return Math.max(
    0,
    ...table.children.map((row) =>
      ElementApi.isElement(row)
        ? row.children.reduce(
            (sum, cell) =>
              sum +
              (ElementApi.isElement(cell)
                ? Math.max(1, Number(cell.colSpan) || 1)
                : 0),
            0,
          )
        : 0,
    ),
  );
}

/**
 * `nodes` with a `blockWidth` on every top-level table that has none, from
 * its column count and the `allowed` steps. Tables in the reading column are
 * left as they are (the block width plugin stamps the default). Returns
 * `nodes` itself when nothing changes.
 */
export function withPastedTableWidths<T>(
  nodes: T[],
  tableType: string = KEYS.table,
  allowed?: readonly TableWidth[],
) {
  let changed = false;
  const result = nodes.map((node) => {
    if (
      !ElementApi.isElement(node) ||
      node.type !== tableType ||
      typeof node[BLOCK_WIDTH_KEY] === 'string'
    ) {
      return node;
    }
    const width = widthForColumnCount(columnCount(node), allowed);
    if (width === 'default') return node;
    changed = true;
    return { ...node, [BLOCK_WIDTH_KEY]: width };
  });
  return changed ? result : nodes;
}

export const PastedTableWidthPlugin = createSlatePlugin({
  key: 'pastedTableWidth',
}).overrideEditor(({ editor, tf: { insertFragment } }) => ({
  transforms: {
    insertFragment(fragment, options) {
      // The lowest block at the caret differs from the highest one when the
      // caret is inside a container, such as a column, or a table cell (a
      // callout is one block).
      const lowest = editor.api.block()?.[0];
      const highest = editor.api.block({ highest: true })?.[0];
      const nested = !!lowest && !!highest && lowest !== highest;
      const type = editor.getType(KEYS.table);
      insertFragment(
        nested
          ? fragment
          : withPastedTableWidths(
              fragment,
              type,
              allowedTableWidths(
                getBlockWidthConfig(editor, { type, children: [] }).widths,
              ),
            ),
        options,
      );
    },
  },
}));
