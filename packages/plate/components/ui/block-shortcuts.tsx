import type { TElement } from 'platejs';
import { KEYS } from 'platejs';
import { KeyboardIcon } from 'lucide-react';
import { useEditorRef } from 'platejs/react';

import {
  getShortcutGroups,
  KEYBOARD_SHORTCUTS_KEY,
} from '../editor/plugins/keyboard-shortcuts';
import { useTranslation } from '../editor/plugins/i18n';
import { useIsApple } from '../../hooks/use-is-apple';
import { SettingsAction, SettingsSection } from './settings-controls';
import { ShortcutGroupList } from './shortcut-group';

/** The blocks the marks format, and that turn into each other. */
const TEXT_BLOCKS: string[] = [KEYS.p, ...KEYS.heading, KEYS.blockquote];

/** The groups that matter while writing in a text block. */
const TEXT_BLOCK_GROUPS = ['text', 'turnInto'];

/**
 * The shortcuts for a text block, such as a paragraph or a heading, below its
 * settings. A list item is a paragraph too. It renders nothing for other
 * blocks, or in an editor without the list of shortcuts.
 */
export function BlockShortcuts({ node }: { node: TElement }) {
  const editor = useEditorRef();
  const isApple = useIsApple();
  const { t } = useTranslation();

  if (
    !editor.plugins[KEYBOARD_SHORTCUTS_KEY] ||
    !TEXT_BLOCKS.some((key) => editor.getType(key) === node.type)
  ) {
    return null;
  }

  const groups = getShortcutGroups(editor, t, isApple).filter((group) =>
    TEXT_BLOCK_GROUPS.includes(group.id),
  );

  return (
    <SettingsSection
      title={t('plate.shortcuts.title', { defaultValue: 'Keyboard shortcuts' })}
      className="mt-6"
      data-block-settings-section="shortcuts"
    >
      {groups.map((group) => (
        <ShortcutGroupList
          key={group.id}
          heading="h4"
          group={{
            ...group,
            // The alternatives are in the list of all the shortcuts.
            rows: group.rows.map((row) => ({
              ...row,
              combos: row.combos?.slice(0, 1),
            })),
          }}
        />
      ))}
      <div>
        <SettingsAction
          icon={<KeyboardIcon />}
          onPress={() =>
            editor.setOption({ key: KEYBOARD_SHORTCUTS_KEY }, 'open', true)
          }
        >
          {t('plate.shortcuts.showAll', { defaultValue: 'All shortcuts' })}
        </SettingsAction>
      </div>
    </SettingsSection>
  );
}
