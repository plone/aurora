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
