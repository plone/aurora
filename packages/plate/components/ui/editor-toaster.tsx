import * as React from 'react';

import { Toaster } from 'sonner';

/*
 * The editor shows its notifications, such as an Undo after deleting
 * something, with sonner when the host has no \`notify\`. Only one editor on
 * the page renders the toaster, so several editors don't stack several of
 * them: the one mounted first, and the next one when it unmounts.
 */

const mounted: symbol[] = [];
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const emit = () => listeners.forEach((listener) => listener());

export function EditorToaster() {
  const [id] = React.useState(() => Symbol('editor-toaster'));

  React.useEffect(() => {
    mounted.push(id);
    emit();
    return () => {
      mounted.splice(mounted.indexOf(id), 1);
      emit();
    };
  }, [id]);

  const isOwner = React.useSyncExternalStore(
    subscribe,
    () => mounted[0] === id,
    () => false,
  );

  return isOwner ? <Toaster position="bottom-center" /> : null;
}
