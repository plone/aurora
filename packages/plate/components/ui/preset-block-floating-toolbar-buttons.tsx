import {
  BoldIcon,
  Code2Icon,
  ItalicIcon,
  StrikethroughIcon,
} from 'lucide-react';
import { KEYS } from 'platejs';
import { useEditorReadOnly } from 'platejs/react';

import { KeyboardShortcutsToolbarButton } from './keyboard-shortcuts-toolbar-button';
import { LinkToolbarButton } from './link-toolbar-button';
import { MarkToolbarButton } from './mark-toolbar-button';
import { ToolbarGroup } from './toolbar';
import { TurnIntoToolbarButton } from './turn-into-toolbar-button';
import { ToggleToolbarButton } from './toggle-toolbar-button';
import { BlockThemeToolbarButton } from './block-theme-toolbar-button';
import { BlockWidthToolbarButton } from './block-width-toolbar-button';
import {
  BulletedListToolbarButton,
  NumberedListToolbarButton,
  TodoListToolbarButton,
} from './list-toolbar-button';

export function BlockFloatingToolbarButtons() {
  const readOnly = useEditorReadOnly();

  return (
    <>
      {!readOnly && (
        <>
          <ToolbarGroup>
            <MarkToolbarButton nodeType={KEYS.bold} tooltip="Bold">
              <BoldIcon />
            </MarkToolbarButton>

            <MarkToolbarButton nodeType={KEYS.italic} tooltip="Italic">
              <ItalicIcon />
            </MarkToolbarButton>

            {/* <MarkToolbarButton
              nodeType={KEYS.underline}
              tooltip="Underline"
            >
              <UnderlineIcon />
            </MarkToolbarButton> */}

            <MarkToolbarButton
              nodeType={KEYS.strikethrough}
              tooltip="Strikethrough"
            >
              <StrikethroughIcon />
            </MarkToolbarButton>

            <LinkToolbarButton />

            <MarkToolbarButton nodeType={KEYS.code} tooltip="Code">
              <Code2Icon />
            </MarkToolbarButton>

            <TurnIntoToolbarButton />
          </ToolbarGroup>

          <ToolbarGroup>
            <NumberedListToolbarButton />
            <BulletedListToolbarButton />
            <TodoListToolbarButton />
            <BlockWidthToolbarButton />
            <BlockThemeToolbarButton />
            <ToggleToolbarButton />
          </ToolbarGroup>

          <ToolbarGroup>
            <KeyboardShortcutsToolbarButton />
          </ToolbarGroup>
        </>
      )}

      {/* <ToolbarGroup>
        <CommentToolbarButton />
        <SuggestionToolbarButton />

        {!readOnly && <MoreToolbarButton />}
      </ToolbarGroup> */}
    </>
  );
}
