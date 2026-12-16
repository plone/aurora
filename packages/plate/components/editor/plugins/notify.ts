import type { SlateEditor } from 'platejs';
import { createPlatePlugin } from 'platejs/react';

import { toast } from 'sonner';

/*
 * Notifications are an app service: the host app shows them with its own
 * toasts, through the `notify` prop of `PlateEditor`. Without one, such as in
 * Storybook or in a host without toasts, the editor shows them with sonner.
 */

export type PlateNotification = {
  title: string;
  description?: string;
  variant?: 'success' | 'error' | 'info';
  /** A button in the notification, such as Undo. */
  action?: { label: string; onAction: () => void };
  /** How long the notification stays, in milliseconds. */
  timeout?: number;
};

/**
 * Shows a notification. Returns a function that closes it, when the host can
 * close its notifications.
 */
export type PlateNotify = (
  notification: PlateNotification,
) => (() => void) | void;

/** Shows the notification with sonner, for the editor's own `Toaster`. */
export const sonnerNotify: PlateNotify = ({
  title,
  description,
  variant,
  action,
  timeout,
}) => {
  const show =
    variant === 'error'
      ? toast.error
      : variant === 'success'
        ? toast.success
        : toast;
  const id = show(title, {
    description,
    duration: timeout,
    action: action && { label: action.label, onClick: action.onAction },
  });
  return () => toast.dismiss(id);
};

type ChangeListener = () => void;

const changeListeners = new WeakMap<object, Set<ChangeListener>>();

/**
 * Calls `listener` after every change of the editor, until the returned
 * function is called. Only editors with the `NotifyPlugin` report changes.
 */
export const onEditorChange = (
  editor: SlateEditor,
  listener: ChangeListener,
) => {
  let listeners = changeListeners.get(editor);
  if (!listeners) {
    listeners = new Set();
    changeListeners.set(editor, listeners);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const NotifyPlugin = createPlatePlugin({
  key: 'notify',
  options: {
    notify: undefined as PlateNotify | undefined,
  },
  handlers: {
    onChange: ({ editor }) => {
      changeListeners.get(editor)?.forEach((listener) => listener());
    },
  },
});

/** The host's `notify`, or sonner's when the host has none. */
export const getNotify = (editor: SlateEditor): PlateNotify =>
  (editor.plugins[NotifyPlugin.key]
    ? editor.getOption(NotifyPlugin, 'notify')
    : undefined) ?? sonnerNotify;
