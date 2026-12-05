import type { SlateEditor } from 'platejs';

import { getTranslation } from '../components/editor/plugins/i18n';
import { getNotify, onEditorChange } from '../components/editor/plugins/notify';
import { announce } from './announce';

export const UNDO_TOAST_DURATION = 8000;

/**
 * Shows a notification about the change just made, such as "Panel deleted",
 * with an Undo action. Call it right after the change. Undo only undoes that
 * change: the notification closes as soon as another change is made or the
 * change is undone, and an Undo pressed after that does nothing. Ctrl+Z
 * undoes the change too.
 */
export function showUndoToast(editor: SlateEditor, message: string) {
  const { t } = getTranslation(editor);
  const change = editor.history.undos.at(-1);
  // Slate puts the operations of one tick in one history batch, so a change
  // made in the same tick, such as normalizing, belongs to this one. Anything
  // added to the batch later is another change.
  let size = change?.operations.length ?? 0;
  queueMicrotask(() => {
    size = change?.operations.length ?? 0;
  });
  const isLatest = () =>
    !!change &&
    editor.history.undos.at(-1) === change &&
    change.operations.length === size;

  let close: (() => void) | void = undefined;
  const unsubscribe = onEditorChange(editor, () => {
    if (isLatest()) return;
    stop();
    close?.();
  });
  // The notification is gone by then.
  const timer = setTimeout(unsubscribe, UNDO_TOAST_DURATION);
  const stop = () => {
    clearTimeout(timer);
    unsubscribe();
  };

  close = getNotify(editor)({
    title: message,
    timeout: UNDO_TOAST_DURATION,
    action: {
      label: t('plate.undo', { defaultValue: 'Undo' }),
      onAction: () => {
        stop();
        if (!isLatest()) return;
        editor.tf.focus();
        editor.undo();
        announce(t('plate.undone', { defaultValue: 'Undone' }));
      },
    },
  });
}
