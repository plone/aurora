import { ListStyleType, toggleList } from '@platejs/list';
import { ListPlugin } from '@platejs/list/react';
import { KEYS } from 'platejs';
import type { PlateEditor } from 'platejs/react';

import { altShortcut } from './shortcut-keys';

const toggle =
  (listStyleType: string) =>
  ({ editor }: { editor: PlateEditor }) => {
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
 * The shortcuts of the lists, with the keys of Google Docs, except the
 * numbered list. There it's Shift+7, which types "/" on many keyboards, such
 * as the Spanish and the German ones: those keys open the list of shortcuts.
 */
export const listShortcuts = {
  toggleNumbered: {
    ...altShortcut('mod+alt+7'),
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
