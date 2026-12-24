import * as React from 'react';

import { ListStyleType, someList, toggleList } from '@platejs/list';
import { useIndentButton, useOutdentButton } from '@platejs/indent/react';
import {
  useLinkToolbarButton,
  useLinkToolbarButtonState,
} from '@platejs/link/react';
import {
  BoldIcon,
  Heading2Icon,
  Heading3Icon,
  Heading4Icon,
  IndentIcon,
  ItalicIcon,
  LinkIcon,
  ListIcon,
  ListOrderedIcon,
  OutdentIcon,
  Redo2Icon,
  Undo2Icon,
} from 'lucide-react';
import { KEYS } from 'platejs';
import {
  useEditorReadOnly,
  useEditorRef,
  useEditorSelector,
  useMarkToolbarButton,
  useMarkToolbarButtonState,
} from 'platejs/react';

import { useTranslation } from '../editor/plugins/i18n';
import {
  getBlockShortcutCombos,
  getShortcutCombos,
} from '../editor/plugins/shortcut-keys';
import { KeyboardShortcutsToolbarButton } from './keyboard-shortcuts-toolbar-button';
import { LINK_SHORTCUT } from './link-toolbar-button';
import { ToolbarButton, ToolbarGroup } from './toolbar';

type ButtonProps = React.ComponentProps<typeof ToolbarButton>;

function MarkButton({
  nodeType,
  ...props
}: ButtonProps & { nodeType: string }) {
  const state = useMarkToolbarButtonState({ nodeType });
  const { props: buttonProps } = useMarkToolbarButton(state);

  return <ToolbarButton {...props} {...buttonProps} />;
}

function HeadingButton({
  blockType,
  ...props
}: ButtonProps & { blockType: string }) {
  const editor = useEditorRef();
  const pressed = useEditorSelector(
    (editor) => editor.api.some({ match: { type: blockType } }),
    [blockType],
  );

  return (
    <ToolbarButton
      {...props}
      pressed={pressed}
      onClick={() => {
        editor.tf.toggleBlock(blockType);
        editor.tf.focus();
      }}
      onMouseDown={(e) => e.preventDefault()}
    />
  );
}

function ListButton({
  listStyleType,
  ...props
}: ButtonProps & { listStyleType: string }) {
  const editor = useEditorRef();
  const pressed = useEditorSelector(
    (editor) => someList(editor, listStyleType),
    [listStyleType],
  );

  return (
    <ToolbarButton
      {...props}
      pressed={pressed}
      onClick={() => {
        toggleList(editor, { listStyleType });
        editor.tf.focus();
      }}
      onMouseDown={(e) => e.preventDefault()}
    />
  );
}

function IndentButton(props: ButtonProps) {
  const { props: buttonProps } = useIndentButton();
  return <ToolbarButton {...props} {...buttonProps} />;
}

function OutdentButton(props: ButtonProps) {
  const { props: buttonProps } = useOutdentButton();
  return <ToolbarButton {...props} {...buttonProps} />;
}

function LinkButton(props: ButtonProps) {
  const state = useLinkToolbarButtonState();
  const { props: buttonProps } = useLinkToolbarButton(state);
  return <ToolbarButton {...props} {...buttonProps} data-plate-focus />;
}

function HistoryButton({
  direction,
  ...props
}: ButtonProps & { direction: 'undo' | 'redo' }) {
  const editor = useEditorRef();
  const disabled = useEditorSelector(
    (editor) =>
      (direction === 'undo' ? editor.history.undos : editor.history.redos)
        .length === 0,
    [direction],
  );

  return (
    <ToolbarButton
      {...props}
      disabled={disabled}
      onClick={() => (direction === 'undo' ? editor.undo() : editor.redo())}
      onMouseDown={(e) => e.preventDefault()}
    />
  );
}

/**
 * The buttons of the rich text editor's fixed toolbar: what the editor
 * edits, and nothing more (see `richtext-html.ts`).
 */
export function RichTextToolbarButtons() {
  const readOnly = useEditorReadOnly();
  const editor = useEditorRef();
  const { t } = useTranslation();

  if (readOnly) return null;

  // The tooltip shows the label, and `aria-label` names the button.
  const label = (key: string, defaultValue: string, shortcut?: string[]) => {
    const text = t(`plate.richtextEditor.${key}`, { defaultValue });
    return { tooltip: text, 'aria-label': text, shortcut };
  };
  const block = (type: string) => getBlockShortcutCombos(editor, type);
  const mark = (type: string) => getShortcutCombos(editor, `${type}.toggle`);

  return (
    <div className="flex w-full flex-wrap">
      <ToolbarGroup>
        <HistoryButton direction="undo" {...label('undo', 'Undo', ['mod+z'])}>
          <Undo2Icon />
        </HistoryButton>
        <HistoryButton
          direction="redo"
          {...label('redo', 'Redo', ['mod+shift+z'])}
        >
          <Redo2Icon />
        </HistoryButton>
      </ToolbarGroup>

      <ToolbarGroup>
        <HeadingButton
          blockType={KEYS.h2}
          {...label('heading2', 'Heading 2', block(KEYS.h2))}
        >
          <Heading2Icon />
        </HeadingButton>
        <HeadingButton
          blockType={KEYS.h3}
          {...label('heading3', 'Heading 3', block(KEYS.h3))}
        >
          <Heading3Icon />
        </HeadingButton>
        <HeadingButton
          blockType={KEYS.h4}
          {...label('heading4', 'Heading 4', block(KEYS.h4))}
        >
          <Heading4Icon />
        </HeadingButton>
      </ToolbarGroup>

      <ToolbarGroup>
        <MarkButton
          nodeType={KEYS.bold}
          {...label('bold', 'Bold', mark(KEYS.bold))}
        >
          <BoldIcon />
        </MarkButton>
        <MarkButton
          nodeType={KEYS.italic}
          {...label('italic', 'Italic', mark(KEYS.italic))}
        >
          <ItalicIcon />
        </MarkButton>
        <LinkButton {...label('link', 'Link', LINK_SHORTCUT)}>
          <LinkIcon />
        </LinkButton>
      </ToolbarGroup>

      <ToolbarGroup>
        <ListButton
          listStyleType={ListStyleType.Disc}
          {...label('bulletedList', 'Bulleted list', block(KEYS.ul))}
        >
          <ListIcon />
        </ListButton>
        <ListButton
          listStyleType={ListStyleType.Decimal}
          {...label('numberedList', 'Numbered list', block(KEYS.ol))}
        >
          <ListOrderedIcon />
        </ListButton>
        <OutdentButton {...label('outdent', 'Outdent', ['shift+tab'])}>
          <OutdentIcon />
        </OutdentButton>
        <IndentButton {...label('indent', 'Indent', ['tab'])}>
          <IndentIcon />
        </IndentButton>
      </ToolbarGroup>

      <ToolbarGroup>
        <KeyboardShortcutsToolbarButton />
      </ToolbarGroup>
    </div>
  );
}
