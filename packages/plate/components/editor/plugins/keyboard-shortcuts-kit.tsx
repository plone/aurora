import { createPlatePlugin } from 'platejs/react';

import { KeyboardShortcutsDialog } from '../../ui/keyboard-shortcuts-dialog';
import {
  isShortcutsHelpEvent,
  KEYBOARD_SHORTCUTS_KEY,
} from './keyboard-shortcuts';

/** The dialog with the editor's shortcuts, which ⌘/ or Ctrl+/ opens. */
export const KeyboardShortcutsKit = [
  createPlatePlugin({
    key: KEYBOARD_SHORTCUTS_KEY,
    options: { open: false },
    handlers: {
      onKeyDown: ({ event, setOption }) => {
        if (!isShortcutsHelpEvent(event)) return;
        event.preventDefault();
        setOption('open', true);
        return true;
      },
    },
    render: { afterEditable: KeyboardShortcutsDialog },
  }),
];
