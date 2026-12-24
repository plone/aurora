import { type Value, TrailingBlockPlugin } from 'platejs';
import { type TPlateEditor, useEditorRef } from 'platejs/react';

import { AccordionKit } from './plugins/accordion/accordion-kit';
import { GridKit } from './plugins/grid/grid-kit';
// import { AIKit } from './plugins/ai-kit';
import { AlignKit } from './plugins/align-kit';
import { AutoformatKit } from './plugins/autoformat-kit';
import { BasicBlocksKit } from './plugins/basic-blocks-kit';
import { BasicMarksKit } from './plugins/basic-marks-kit';
import { BlockMenuKit } from './plugins/block-menu-kit';
import { BlockInsertKit } from './plugins/block-insert/block-insert-kit';
import { BlockPlaceholderKit } from './plugins/block-placeholder-kit';
import { CalloutKit } from './plugins/callout-kit';
import { CodeBlockKit } from './plugins/code-block-kit';
import { ColumnKit } from './plugins/column-kit';
import { CommentKit } from './plugins/comment-kit';
import { CursorOverlayKit } from './plugins/cursor-overlay-kit';
import { DiscussionKit } from './plugins/discussion-kit';
// import { DndKit } from './plugins/dnd-kit';
import { DocxKit } from './plugins/docx-kit';
import { ExitBreakKit } from './plugins/exit-break-kit';
import { FloatingToolbarKit } from './plugins/floating-toolbar-kit';
import { FontKit } from './plugins/font-kit';
import { KeyboardShortcutsKit } from './plugins/keyboard-shortcuts-kit';
import { LineHeightKit } from './plugins/line-height-kit';
import { LegacyPastePlugin } from './plugins/legacy-paste-plugin';
import { ListKit } from './plugins/list-kit';
import { MarkdownKit } from './plugins/markdown-kit';
import { MentionKit } from './plugins/mention-kit';
import { BlockWidthKit } from './plugins/block-width-kit';
import { BlockAnatomyKit } from './plugins/block-anatomy-kit';
import { StyleFieldsKit } from './plugins/style-fields-kit';
import { createSlashKit } from './plugins/slash-kit';
import type { SlashMenuConfig } from './plugins/slash-menu';
import { SuggestionKit } from './plugins/suggestion-kit';
import { TableKit } from './plugins/table-kit';
import { TocKit } from './plugins/toc-kit';
import { ToggleKit } from './plugins/toggle-kit';

export type BlockEditorKitOptions = {
  slashMenu?: SlashMenuConfig;
};

export const createBlockEditorKit = ({
  slashMenu,
}: BlockEditorKitOptions = {}) => [
  // Normalizes legacy Slate fragments pasted from a legacy volto-slate editor.
  LegacyPastePlugin,
  // ...AIKit,
  ...BlockMenuKit,

  // Elements
  ...BasicBlocksKit,
  ...CodeBlockKit,
  ...TableKit,
  ...ToggleKit,
  ...TocKit,
  ...CalloutKit,
  ...ColumnKit,
  ...AccordionKit,
  ...GridKit,
  ...MentionKit,

  // Marks
  ...BasicMarksKit,
  ...FontKit,

  // Block Style
  ...BlockAnatomyKit,
  ...StyleFieldsKit,
  ...ListKit,
  ...AlignKit,
  ...LineHeightKit,

  // Collaboration
  ...DiscussionKit,
  ...CommentKit,
  ...SuggestionKit,

  // Editing
  ...createSlashKit({ menu: slashMenu }),
  ...AutoformatKit,
  ...CursorOverlayKit,
  // ...DndKit,
  ...ExitBreakKit,
  TrailingBlockPlugin,

  // Parsers
  ...DocxKit,
  ...MarkdownKit,

  ...BlockWidthKit,

  // UI
  ...BlockInsertKit,
  ...BlockPlaceholderKit,
  ...KeyboardShortcutsKit,
  ...FloatingToolbarKit,
];

export const BlockEditorKit = createBlockEditorKit();

export type MyEditor = TPlateEditor<Value, (typeof BlockEditorKit)[number]>;

export const useEditor = () => useEditorRef<MyEditor>();
