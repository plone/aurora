import { ListStyleType, toggleList } from '@platejs/list';
import { ListPlugin } from '@platejs/list/react';
import { KEYS } from 'platejs';
import type { PlateEditor } from 'platejs/react';

import { isShortcutsHelpEvent } from './keyboard-shortcuts';

const toggle =
  (listStyleType: string) =>
  ({ editor, event }: { editor: PlateEditor; event: KeyboardEvent }) => {
    // "/" is Shift+7 on some keyboards, such as the German and the Spanish
    // ones: there, these keys open the list of shortcuts.
    if (isShortcutsHelpEvent(event)) return false;

    // The title, the cells of a code block or a Plone block can't be lists.
    const types = editor.getPlugin(ListPlugin).inject.targetPlugins ?? [];
    const blocks = editor.api.blocks({ mode: 'lowest' });
    if (
      !blocks.length ||
      !blocks.every(([node]) =>
        types.some((key) => editor.getType(key) === node.type),
      )
    ) {
      return false;
    }

    toggleList(editor, { listStyleType });
  };

/**
 * The shortcuts of the lists, with the keys of Google Docs. The numbered list
 * has a second combination for the keyboards where "/" is Shift+7.
 */
export const listShortcuts = {
  toggleNumbered: {
    keys: ['mod+shift+7', 'mod+alt+7'],
    handler: toggle(ListStyleType.Decimal),
  },
  toggleBulleted: {
    keys: ['mod+shift+8'],
    handler: toggle(ListStyleType.Disc),
  },
};

export const todoListShortcuts = {
  toggleTodo: {
    keys: ['mod+shift+9'],
    handler: toggle(KEYS.listTodo),
  },
};
