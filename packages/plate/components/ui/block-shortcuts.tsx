import type { TElement } from 'platejs';
import { KEYS } from 'platejs';
import { useEditorRef } from 'platejs/react';

import {
  getShortcutGroups,
  KEYBOARD_SHORTCUTS_KEY,
  SHORTCUTS_HELP_COMBO,
} from '../editor/plugins/keyboard-shortcuts';
import { useTranslation } from '../editor/plugins/i18n';
import { useIsApple } from '../../hooks/use-is-apple';
import { SettingsSection } from './settings-controls';
import { ShortcutHint, ShortcutKeysText } from './shortcut';

/** The blocks the marks format, and that turn into each other. */
const TEXT_BLOCKS: string[] = [KEYS.p, ...KEYS.heading, KEYS.blockquote];

/** The few shortcuts worth learning first: the dialog has them all. */
const ESSENTIALS = [
  'typed-insert',
  KEYS.bold,
  KEYS.italic,
  KEYS.link,
  KEYS.h2,
  KEYS.ul,
];

/**
 * The essential shortcuts for a text block, such as a paragraph or a heading,
 * below its settings, and a button that opens the list of them all. A list
 * item is a paragraph too. It renders nothing for other blocks, or in an
 * editor without the list of shortcuts.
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

  const rows = getShortcutGroups(editor, t, isApple).flatMap(
    (group) => group.rows,
  );
  const essentials = ESSENTIALS.flatMap(
    (id) => rows.find((row) => row.id === id) ?? [],
  );

  return (
    <SettingsSection
      title={t('plate.shortcuts.title', { defaultValue: 'Keyboard shortcuts' })}
      className="mt-6 gap-2"
      data-block-settings-section="shortcuts"
    >
      <dl className="text-sm text-quanta-iron">
        {essentials.map(({ id, label, combos, typed }) => (
          <div key={id} className="flex items-center justify-between py-0.5">
            <dt>{label}</dt>
            <dd>
              {typed ? (
                <span className="text-xs">{typed}</span>
              ) : (
                <ShortcutKeysText combo={combos?.[0]} />
              )}
            </dd>
          </div>
        ))}
      </dl>
      <button
        type="button"
        className={`
          flex items-center justify-between rounded-sm text-sm text-quanta-sapphire
          underline-offset-2
          hover:underline
          focus-visible:outline-2 focus-visible:outline-quanta-cobalt
        `}
        onClick={() =>
          editor.setOption({ key: KEYBOARD_SHORTCUTS_KEY }, 'open', true)
        }
      >
        {t('plate.shortcuts.showAll', { defaultValue: 'All shortcuts' })}
        <ShortcutHint combo={SHORTCUTS_HELP_COMBO} />
      </button>
    </SettingsSection>
  );
}
