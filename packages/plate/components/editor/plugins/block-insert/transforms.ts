import {
  ElementApi,
  KEYS,
  PathApi,
  TextApi,
  type Path,
  type SlateEditor,
} from 'platejs';

import {
  getSettingsTarget,
  selectionMovedSinceTarget,
  setSettingsTarget,
} from '../block-settings/target';
import { createEmptyParagraph } from '../containers';

/*
 * Inserting a block from an insert point. The block is chosen first, and only
 * then the page changes.
 */

/**
 * Whether a node is an empty paragraph, ready to become another block. One
 * with an inline element, such as a mention, isn't: it has no text either.
 */
export const isEmptyParagraph = (editor: SlateEditor, node: unknown) =>
  ElementApi.isElement(node) &&
  node.type === editor.getType(KEYS.p) &&
  !node.listStyleType &&
  node.children.every((child) => TextApi.isText(child) && !child.text);

/**
 * Removes the empty line that a block was inserted from. The block moves up,
 * and the selection with it: that doesn't count as leaving the settings that
 * the block opened, such as a new grid's.
 */
export const removeInsertLine = (editor: SlateEditor, at: Path) => {
  const target = getSettingsTarget(editor);
  const isCurrent = target && !selectionMovedSinceTarget(editor);
  editor.tf.removeNodes({ at });
  if (isCurrent) setSettingsTarget(editor, target);
};

/** Where a new block goes, and whether it takes the place of the one there. */
export type InsertTarget = { at: Path; replace: boolean };

/**
 * Where a block goes at `index` of the page (an empty `parentPath`), or of a
 * column or panel. An empty line that's there is replaced, and so is the last
 * one when the block goes at the end.
 */
export const getInsertTarget = (
  editor: SlateEditor,
  parentPath: Path,
  index: number,
): InsertTarget => {
  const isEmptyAt = (at: number) =>
    at >= 0 &&
    isEmptyParagraph(editor, editor.api.node([...parentPath, at])?.[0]);
  const isEnd = !editor.api.node([...parentPath, index]);

  if (isEnd && isEmptyAt(index - 1)) {
    return { at: [...parentPath, index - 1], replace: true };
  }
  return { at: [...parentPath, index], replace: isEmptyAt(index) };
};

/**
 * Inserts a chosen block. `insert` is what the block's item does in the slash
 * menu, and works from an empty line that holds the selection: this makes
 * one for it, and leaves none behind, in a single undo step.
 */
export const insertChosenBlock = (
  editor: SlateEditor,
  { at, replace }: InsertTarget,
  insert: () => void,
) => {
  editor.tf.withNewBatch(() => {
    if (!replace) editor.tf.insertNodes(createEmptyParagraph(), { at });
    editor.tf.select(editor.api.start(at));

    const line = editor.api.pathRef(at);
    insert();
    const path = line.unref();

    // Some blocks, such as tables, go after the line instead of replacing it.
    const { selection } = editor;
    if (
      path &&
      selection &&
      !PathApi.isAncestor(path, selection.anchor.path) &&
      isEmptyParagraph(editor, editor.api.node(path)?.[0])
    ) {
      removeInsertLine(editor, path);
    }
  });
};
