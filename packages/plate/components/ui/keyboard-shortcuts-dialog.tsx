import { BlockSelectionPlugin } from '@platejs/selection/react';
import { useEditorRef, usePluginOption } from 'platejs/react';

import {
  getShortcutGroups,
  KEYBOARD_SHORTCUTS_KEY,
} from '../editor/plugins/keyboard-shortcuts';
import { useTranslation } from '../editor/plugins/i18n';
import { useIsApple } from '../../hooks/use-is-apple';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './dialog';
import { ShortcutGroupList } from './shortcut-group';

/** The shortcuts that work in this editor. */
export function KeyboardShortcutsDialog() {
  const editor = useEditorRef();
  const open = !!usePluginOption({ key: KEYBOARD_SHORTCUTS_KEY }, 'open');
  const isApple = useIsApple();
  const { t } = useTranslation();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) =>
        editor.setOption({ key: KEYBOARD_SHORTCUTS_KEY }, 'open', next)
      }
    >
      <DialogContent
        className={`
          max-h-[85vh] overflow-y-auto
          sm:max-w-3xl
        `}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          // With blocks selected, the focus goes back to them.
          if (
            editor.plugins[BlockSelectionPlugin.key] &&
            editor.getOption(BlockSelectionPlugin, 'isSelectingSome')
          ) {
            editor.getApi(BlockSelectionPlugin).blockSelection.focus();
          } else {
            editor.tf.focus();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {t('plate.shortcuts.title', { defaultValue: 'Keyboard shortcuts' })}
          </DialogTitle>
          <DialogDescription>
            {t('plate.shortcuts.description', {
              defaultValue: 'What you can press or type in this editor.',
            })}
          </DialogDescription>
        </DialogHeader>

        <div
          className={`
            gap-8
            sm:columns-2
          `}
        >
          {getShortcutGroups(editor, t, isApple).map((group) => (
            <ShortcutGroupList
              key={group.id}
              group={group}
              className="mb-6 break-inside-avoid"
            />
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
