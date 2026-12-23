import type { PlateEditor } from 'platejs/react';

/**
 * Runs `callback` as soon as the block with the selection is rendered, before
 * it's painted. Slate can't take the focus earlier, and later, what's typed
 * right after a choice would be lost.
 */
export const onceRendered = (editor: PlateEditor, callback: () => void) => {
  const root = editor.api.toDOMNode(editor);
  if (!root) return;
  const run = () => {
    if (
      editor.operations.length > 0 ||
      !editor.selection ||
      !editor.api.toDOMRange(editor.selection)
    ) {
      return;
    }
    observer.disconnect();
    clearTimeout(timer);
    callback();
  };
  const observer = new MutationObserver(run);
  observer.observe(root, { childList: true, subtree: true });
  // Text chosen for an empty line changes nothing in the page.
  const timer = setTimeout(() => {
    run();
    observer.disconnect();
  }, 100);
};

/**
 * Makes sure that the editor has the focus, with the caret at its selection.
 * Slate takes it for focused while an input inside it, such as the slash menu's,
 * has the focus, and then does nothing when that input goes away with it: in a
 * column of a grid, what's typed next would be lost.
 */
export const ensureEditorFocus = (editor: PlateEditor) => {
  const root = editor.api.toDOMNode(editor);
  const range = editor.selection && editor.api.toDOMRange(editor.selection);
  if (!root || !range || root.contains(document.activeElement)) return;
  root.focus({ preventScroll: true });
  document
    .getSelection()
    ?.setBaseAndExtent(
      range.startContainer,
      range.startOffset,
      range.endContainer,
      range.endOffset,
    );
};
