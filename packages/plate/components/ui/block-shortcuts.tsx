import type { TElement } from 'platejs';
import { KEYS } from 'platejs';
import { KeyboardIcon } from 'lucide-react';
import { useEditorRef } from 'platejs/react';

import {
  KEYBOARD_SHORTCUTS_KEY,
  SHORTCUTS_HELP_COMBO,
} from '../editor/plugins/keyboard-shortcuts';
import { useTranslation } from '../editor/plugins/i18n';
import { toAriaKeyShortcuts } from '../editor/plugins/shortcut-keys';
import { TITLE_BLOCK_TYPE } from '../editor/plugins/title';
import { useIsApple } from '../../hooks/use-is-apple';
import { ShortcutKeys } from './shortcut';

/** The blocks to write in. The title is the first one of a new page. */
const TEXT_BLOCKS: string[] = [
  TITLE_BLOCK_TYPE,
  KEYS.p,
  ...KEYS.heading,
  KEYS.blockquote,
];

/**
 * A pill that opens the list of shortcuts, at the bottom of the host's
 * settings container, or after the settings if they are longer. Render it as
 * a child of the container. It renders nothing in an editor without the list.
 */
export function ShortcutsPill() {
  const editor = useEditorRef();
  const isApple = useIsApple();
  const { t } = useTranslation();

  if (!editor.plugins[KEYBOARD_SHORTCUTS_KEY]) return null;

  return (
    // `top-full` moves it down as far as the container goes. Phones have no
    // keyboard to press the shortcuts with.
    <div
      className={`
        sticky top-full flex justify-center pt-6
        max-md:hidden
      `}
    >
      <button
        type="button"
        aria-keyshortcuts={toAriaKeyShortcuts([SHORTCUTS_HELP_COMBO], isApple)}
        aria-label={t('plate.shortcuts.title', {
          defaultValue: 'Keyboard shortcuts',
        })}
        className={`
          inline-flex cursor-pointer items-center gap-2 rounded-full bg-quanta-arctic py-1.5 pr-2.5
          pl-4 text-sm font-medium text-quanta-royal transition-colors
          hover:bg-quanta-sky
          focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-quanta-cobalt
        `}
        onClick={() =>
          editor.setOption({ key: KEYBOARD_SHORTCUTS_KEY }, 'open', true)
        }
      >
        <KeyboardIcon aria-hidden="true" className="size-4" />
        {t('plate.shortcuts.shortTitle', { defaultValue: 'Shortcuts' })}
        <ShortcutKeys
          combo={SHORTCUTS_HELP_COMBO}
          keyClassName="border-quanta-azure bg-quanta-air text-current"
        />
      </button>
    </div>
  );
}

/** The pill for a text block, such as the title or a paragraph, only. */
export function BlockShortcuts({ node }: { node: TElement }) {
  const editor = useEditorRef();
  return TEXT_BLOCKS.some((key) => editor.getType(key) === node.type) ? (
    <ShortcutsPill />
  ) : null;
}
