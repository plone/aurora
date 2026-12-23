import {
  ElementApi,
  KEYS,
  PathApi,
  TextApi,
  type Path,
  type SlateEditor,
} from 'platejs';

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

/** Where a new block goes, and whether it takes the place of the one there. */
export type InsertTarget = { at: Path; replace: boolean };

/** After the block at `path`, or in its place when it's an empty line. */
export const getInsertTarget = (
  editor: SlateEditor,
  path: Path,
): InsertTarget =>
  isEmptyParagraph(editor, editor.api.node(path)?.[0])
    ? { at: path, replace: true }
    : { at: PathApi.next(path), replace: false };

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
      editor.tf.removeNodes({ at: path });
    }
  });
};
