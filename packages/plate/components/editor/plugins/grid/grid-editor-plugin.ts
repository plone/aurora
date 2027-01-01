import { ElementApi, PathApi, type SlateEditor, type TElement } from 'platejs';
import { createPlatePlugin } from 'platejs/react';

import {
  getBlocksParentContent,
  getInnerBlockEntry,
  removeInnerBlock,
} from '../containers';
import { TITLE_BLOCK_TYPE } from '../title';
import { moveColumnBy } from './column-actions';
import { getColumnEntry, getGridEntry } from './editor-transforms';
import { getGridOptions } from './options';
import { GRID_KEY } from './types';
import {
  getUnsetColumnEntry,
  GRID_EDITOR_KEY,
  setTextColumn,
  type GridEditorOptions,
} from './unset-column';

export { GRID_EDITOR_KEY };

type KeyEvent = Pick<
  KeyboardEvent,
  'key' | 'shiftKey' | 'altKey' | 'metaKey' | 'ctrlKey' | 'preventDefault'
> & { defaultPrevented?: boolean };

const rangeOf = (editor: SlateEditor, path: number[]) => ({
  anchor: editor.api.start(path)!,
  focus: editor.api.end(path)!,
});

const isWhole = (editor: SlateEditor, path: number[]) => {
  const selection = editor.selection;
  if (!selection) return false;
  const range = rangeOf(editor, path);
  const edges = editor.api.edges(selection);
  if (!edges) return false;
  const [start, end] = edges;
  return (
    PathApi.equals(start.path, range.anchor.path) &&
    start.offset === range.anchor.offset &&
    PathApi.equals(end.path, range.focus.path) &&
    end.offset === range.focus.offset
  );
};

const isGrid = (node: unknown) =>
  ElementApi.isElement(node) && node.type === GRID_KEY;

/**
 * Backspace at the start of the block right after a grid, or Delete at the
 * end of the block right before one: keeps the block out of the grid, and
 * removes it when it's empty. Returns `true` when it handled the key.
 */
const handleGridNeighbor = (editor: SlateEditor, event: KeyEvent): boolean => {
  if (event.key !== 'Backspace' && event.key !== 'Delete') return false;
  if (event.altKey || event.metaKey || event.ctrlKey) return false;
  const selection = editor.selection;
  if (!selection || !editor.api.isCollapsed()) return false;
  const block = editor.api.block();
  if (!block) return false;
  const [node, blockPath] = block;
  if (editor.api.isVoid(node)) return false;
  // The title stays, even if it's empty.
  const isEmpty = node.type !== TITLE_BLOCK_TYPE && editor.api.isEmpty(node);

  if (event.key === 'Backspace') {
    const gridPath = PathApi.previous(blockPath);
    if (!gridPath || !isGrid(editor.api.node(gridPath)?.[0])) return false;
    // List items outdent first, as anywhere else.
    if ((node as { indent?: number }).indent) return false;
    if (!editor.api.isStart(selection.anchor, blockPath)) return false;

    event.preventDefault();
    editor.tf.withoutNormalizing(() => {
      if (isEmpty) editor.tf.removeNodes({ at: blockPath });
      editor.tf.select(editor.api.end(gridPath)!);
    });
    return true;
  }

  const gridPath = PathApi.next(blockPath);
  if (!isGrid(editor.api.node(gridPath)?.[0])) return false;
  if (!editor.api.isEnd(selection.anchor, blockPath)) return false;

  event.preventDefault();
  if (isEmpty) {
    editor.tf.withoutNormalizing(() => {
      editor.tf.removeNodes({ at: blockPath });
      editor.tf.select(editor.api.start(blockPath)!);
    });
  }
  return true;
};

/** Handles a key in a column of a grid with `singleBlock`. */
const handleSingleBlockKey = (
  editor: SlateEditor,
  event: KeyEvent,
  column: TElement,
): boolean => {
  const content = getBlocksParentContent(editor, column.children);
  const isRemove = event.key === 'Backspace' || event.key === 'Delete';

  if (content === 'block') {
    const block = getInnerBlockEntry(editor);
    if (isRemove && block) removeInnerBlock(editor, block[1]);
    return isRemove || event.key === 'Enter';
  }
  if (getUnsetColumnEntry(editor)) {
    if (['Enter', ' ', '/'].includes(event.key)) {
      // The chooser belongs to the column's button.
      editor.api
        .toDOMNode(column)
        ?.querySelector<HTMLElement>('[data-grid-add-block]')
        ?.click();
    }
    return isRemove || event.key === 'Enter' || event.key.length === 1;
  }
  if (content === 'empty' && isRemove && column.children.length === 1) {
    setTextColumn(editor, null);
    return true;
  }
  return false;
};

/**
 * Handles a key press in a grid. Returns `true` when it handled it.
 *
 * - Columns never merge: Backspace at the start of a column's first block
 *   and Delete at the end of its last block do nothing.
 * - ArrowDown at the end of a column goes to the start of the next column,
 *   and ArrowUp at the start of a column to the end of the one before.
 * - Mod+A selects the column, then the grid, then the document.
 * - Alt+Shift+← and → move the column that holds the caret.
 * - With `singleBlock`, a column with a Plone block is full: Enter on the block
 *   does nothing, and Backspace or Delete empties the column. A column without
 *   a block takes no text: Enter, Space or "/" open its block chooser. Backspace
 *   or Delete in a text column without text goes back to choosing.
 * - The blocks around a grid never merge into it either: Backspace at the
 *   start of the block after it moves to the end of its last column, and
 *   Delete at the end of the block before it does nothing. Either key
 *   removes that block when it's empty.
 */
export const handleGridKeyDown = (
  editor: SlateEditor,
  event: KeyEvent,
): boolean => {
  if (event.defaultPrevented) return false;
  const column = getColumnEntry(editor);
  if (!column) return handleGridNeighbor(editor, event);
  const [columnNode, columnPath] = column;

  const isSelectAll =
    (event.metaKey || event.ctrlKey) &&
    !event.altKey &&
    event.key.toLowerCase() === 'a';
  if (isSelectAll) {
    if (!isWhole(editor, columnPath)) {
      event.preventDefault();
      editor.tf.select(rangeOf(editor, columnPath));
      return true;
    }
    const grid = getGridEntry(editor);
    if (grid && !isWhole(editor, grid[1])) {
      event.preventDefault();
      editor.tf.select(rangeOf(editor, grid[1]));
      return true;
    }
    return false;
  }

  const isMove =
    event.altKey &&
    event.shiftKey &&
    !event.metaKey &&
    !event.ctrlKey &&
    (event.key === 'ArrowLeft' || event.key === 'ArrowRight');
  if (isMove) {
    event.preventDefault();
    moveColumnBy(editor, columnPath, event.key === 'ArrowLeft' ? -1 : 1);
    return true;
  }

  if (event.altKey || event.metaKey || event.ctrlKey) return false;
  if (!editor.selection || !editor.api.isCollapsed()) return false;
  if (
    getGridOptions(editor).singleBlock &&
    handleSingleBlockKey(editor, event, columnNode)
  ) {
    event.preventDefault();
    return true;
  }
  const anchor = editor.selection.anchor;
  const columnStart = editor.api.isStart(anchor, columnPath);
  const columnEnd = editor.api.isEnd(anchor, columnPath);

  if (event.key === 'Backspace' && columnStart) {
    // List items outdent first, as anywhere else.
    const first = columnNode.children[0] as TElement & { indent?: number };
    if (first?.indent) return false;
    event.preventDefault();
    return true;
  }
  if (event.key === 'Delete' && columnEnd) {
    event.preventDefault();
    return true;
  }

  const index = columnPath.at(-1)!;
  const gridPath = PathApi.parent(columnPath);
  const grid = editor.api.node<TElement>(gridPath)?.[0];
  if (event.key === 'ArrowDown' && columnEnd && !event.shiftKey) {
    if (!grid || index >= grid.children.length - 1) return false;
    event.preventDefault();
    editor.tf.select(editor.api.start([...gridPath, index + 1])!);
    return true;
  }
  if (event.key === 'ArrowUp' && columnStart && !event.shiftKey) {
    if (index === 0) return false;
    event.preventDefault();
    editor.tf.select(editor.api.end([...gridPath, index - 1])!);
    return true;
  }
  return false;
};

/** The grid's keyboard handling in the editor. */
export const GridEditorPlugin = createPlatePlugin({
  key: GRID_EDITOR_KEY,
  options: { textColumn: null } as GridEditorOptions,
  // Runs before the plugins that merge blocks on Backspace and Delete.
  priority: 200,
  handlers: {
    onKeyDown: ({ editor, event }) =>
      handleGridKeyDown(editor, event as unknown as KeyEvent),
  },
}).overrideEditor(({ editor, tf: { insertText } }) => ({
  transforms: {
    insertText(text, options) {
      // A column without a block takes no text, also from an input method.
      if (!options?.at && getUnsetColumnEntry(editor)) return;
      insertText(text, options);
    },
  },
}));
