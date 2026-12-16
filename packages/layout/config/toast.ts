import { type ReactNode } from 'react';
import { flushSync } from 'react-dom';

import type { ConfigType } from '@plone/registry';
import { UNSTABLE_ToastQueue as RACToastQueue } from 'react-aria-components';

export type Toast = {
  error: (content: ReactNode | null) => string | number;
};
// Define the type for our toast content.
export type ToastItem = {
  title: string;
  description?: string;
  icon?: ReactNode;
  className?: string;
  /** A button in the toast, such as Undo. Pressing it closes the toast. */
  action?: { label: string; onAction: () => void };
};

export type ShowToastOptions = {
  /** How long the toast stays, in milliseconds. */
  timeout?: number;
};
export type ToastQueue = RACToastQueue<ToastItem>;

// Create a global ToastQueue.
export const toastQueue = new RACToastQueue<ToastItem>({
  // Wrap state updates in a CSS view transition.
  wrapUpdate(fn) {
    if ('startViewTransition' in document) {
      document.startViewTransition(() => {
        flushSync(fn);
      });
    } else {
      fn();
    }
  },
});

export default function install(config: ConfigType) {
  config.registerUtility({
    name: 'queue',
    type: 'toast',
    method: () => toastQueue,
  });
  // Returns the toast's key, for `close`.
  config.registerUtility({
    name: 'show',
    type: 'toast',
    method: (queueElement: ToastItem, options: ShowToastOptions = {}) =>
      toastQueue.add(queueElement, { timeout: options.timeout ?? 25000 }),
  });
  config.registerUtility({
    name: 'close',
    type: 'toast',
    method: (key: string) => {
      toastQueue.close(key);
    },
  });
}
