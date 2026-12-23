import {
  ElementApi,
  PathApi,
  type Path,
  type SlateEditor,
  type TElement,
} from 'platejs';

import { setSettingsTarget } from '../block-settings';
import { getBlockContainer, splitForSingleBlock } from '../containers';
import { TITLE_BLOCK_TYPE } from '../title';
import { equalLayout, getGridOptions } from './options';
import { createGrid, isGridColumnElement, isGridElement } from './transforms';
import { GRID_COLUMN_KEY, GRID_KEY } from './types';

/*
 * Editing operations on grids, for the editor's menus and keyboard.
 */

/**
 * Inserts a grid with 2 equal, empty columns after the block that holds the
 * selection, puts the caret in its first column, and shows its settings.
 */
export const insertGrid = (editor: SlateEditor) => {
  const block = editor.api.block({ highest: true });
  const at = block ? PathApi.next(block[1]) : [editor.children.length];
  const grid = createGrid();
  editor.tf.insertNodes(grid, { at });
  editor.tf.select(editor.api.start([...at, 0, 0]));
  editor.tf.focus();
  // A new grid shows its settings: the column count and the layout come
  // next.
  setSettingsTarget(editor, { type: GRID_KEY, id: grid.id });
  return at;
};

/**
 * Wraps the selected top-level blocks into the first column of a grid with 2
 * columns. With `singleBlock`, each Plone block and each run of text gets a
 * column of its own, and what doesn't fit in the most columns a grid can have
 * stays below it. The page title is never wrapped, and nothing happens inside a
 * container or a grid.
 */
export const turnIntoGrid = (editor: SlateEditor): boolean => {
  if (!editor.selection) return false;
  if (getBlockContainer(editor, editor.selection)) return false;
  if (editor.api.above({ match: { type: GRID_KEY } })) return false;

  const entries = editor.api
    .blocks<TElement>({ mode: 'highest' })
    .filter(([node]) => node.type !== TITLE_BLOCK_TYPE);
  if (entries.length === 0) return false;

  const at = entries[0][1];
  const { maxColumns, singleBlock } = getGridOptions(editor);
  let columns = [entries.map(([node]) => node)];
  if (singleBlock) {
    columns = [];
    for (const [node] of entries) {
      const last = columns.at(-1);
      if (last && splitForSingleBlock(editor, last, [node]).inside.length > 0) {
        last.push(node);
      } else {
        columns.push([node]);
      }
    }
    columns = columns.slice(0, maxColumns);
  }
  const grid = createGrid({
    layout: equalLayout(Math.max(2, columns.length)),
  });
  columns.forEach((blocks, index) => {
    grid.children[index].children = blocks;
  });
  editor.tf.withoutNormalizing(() => {
    for (const [, path] of entries.slice(0, columns.flat().length).reverse()) {
      editor.tf.removeNodes({ at: path });
    }
    editor.tf.insertNodes(grid, { at });
  });
  editor.tf.select(editor.api.start([...at, 0, 0]));
  return true;
};

/** The column that holds a location, by default the selection. */
export const getColumnEntry = (
  editor: SlateEditor,
  at = editor.selection,
): [TElement, Path] | undefined => {
  if (!at) return undefined;
  return editor.api.above<TElement>({ at, match: { type: GRID_COLUMN_KEY } });
};

/** The grid that holds a location, by default the selection. */
export const getGridEntry = (
  editor: SlateEditor,
  at = editor.selection,
): [TElement, Path] | undefined => {
  if (!at) return undefined;
  return editor.api.above<TElement>({ at, match: { type: GRID_KEY } });
};

/**
 * The path of a node of a grid, looked up in the editor's value. Slate's
 * `findPath` reads maps that React updates when it renders, so right after
 * nodes move it can still return their old position.
 */
export const findGridNodePath = (
  editor: SlateEditor,
  element: unknown,
): Path | undefined => {
  for (const [, path] of editor.api.nodes({
    at: [],
    match: (node) =>
      node === element && (isGridElement(node) || isGridColumnElement(node)),
  })) {
    return path;
  }
  return undefined;
};

/** Whether a node is a grid column. */
export const isColumn = (node: unknown): node is TElement =>
  ElementApi.isElement(node) && node.type === GRID_COLUMN_KEY;
