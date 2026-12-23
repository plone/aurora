import type { Path, SlateEditor, TElement } from 'platejs';

import { getBlocksParentContent } from '../containers';
import { getColumnEntry } from './editor-transforms';
import { getGridOptions } from './options';

/*
 * With `singleBlock`, a column starts unset: it shows a button that opens the
 * block chooser, and no text editor. An unset column and a text column without
 * any text have the same value, an empty paragraph, so the editor keeps which
 * column is being written in. Once the caret leaves it empty, it's unset again.
 */

export const GRID_EDITOR_KEY = 'gridEditor';

export type GridEditorOptions = {
  /** The ID of the text column that holds the caret. */
  textColumn: string | null;
};

const getTextColumn = (editor: SlateEditor) =>
  (editor.getOptions({ key: GRID_EDITOR_KEY }) as Partial<GridEditorOptions>)
    .textColumn ?? null;

/** Sets the text column that holds the caret, if any. */
export const setTextColumn = (editor: SlateEditor, id: string | null) => {
  if (getTextColumn(editor) === id) return;
  editor.setOption(
    { key: GRID_EDITOR_KEY },
    'textColumn' as never,
    id as never,
  );
};

/** Whether a column has no block yet, and isn't being written in. */
export const isUnsetColumn = (
  editor: SlateEditor,
  column: TElement,
  textColumn = getTextColumn(editor),
) =>
  !!getGridOptions(editor).singleBlock &&
  textColumn !== column.id &&
  getBlocksParentContent(editor, column.children) === 'empty';

/** The unset column that holds the selection, if any. */
export const getUnsetColumnEntry = (
  editor: SlateEditor,
): [TElement, Path] | undefined => {
  const column = getColumnEntry(editor);
  return column && isUnsetColumn(editor, column[0]) ? column : undefined;
};

/**
 * Keeps `textColumn` up to date as a column changes: a column with text stays a
 * text column when its text is deleted, until the caret leaves it.
 */
export const syncTextColumn = (editor: SlateEditor, column: TElement) => {
  if (!getGridOptions(editor).singleBlock) return;
  const holdsCaret = getColumnEntry(editor)?.[0].id === column.id;
  const content = getBlocksParentContent(editor, column.children);
  if (holdsCaret && content === 'text') {
    setTextColumn(editor, column.id as string);
  } else if (
    getTextColumn(editor) === column.id &&
    (!holdsCaret || content === 'block')
  ) {
    setTextColumn(editor, null);
  }
};
