import { KeyboardIcon } from 'lucide-react';
import { useEditorRef } from 'platejs/react';

import { useTranslation } from '../editor/plugins/i18n';
import {
  KEYBOARD_SHORTCUTS_KEY,
  SHORTCUTS_HELP_COMBO,
} from '../editor/plugins/keyboard-shortcuts';
import { useIsTouchDevice } from '../../hooks/use-is-touch-device';
import { ToolbarButton } from './toolbar';

const SHORTCUT = [SHORTCUTS_HELP_COMBO];

/** Opens the list of the editor's shortcuts. */
export function KeyboardShortcutsToolbarButton() {
  const editor = useEditorRef();
  const isTouch = useIsTouchDevice();
  const { t } = useTranslation();

  if (isTouch || !editor.plugins[KEYBOARD_SHORTCUTS_KEY]) return null;

  return (
    <ToolbarButton
      tooltip={t('plate.shortcuts.title', {
        defaultValue: 'Keyboard shortcuts',
      })}
      shortcut={SHORTCUT}
      onClick={() =>
        editor.setOption({ key: KEYBOARD_SHORTCUTS_KEY }, 'open', true)
      }
      onMouseDown={(event) => event.preventDefault()}
    >
      <KeyboardIcon />
    </ToolbarButton>
  );
}
