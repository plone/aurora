import { BoldRules, HeadingRules, ItalicRules } from '@platejs/basic-nodes';
import {
  BoldPlugin,
  H2Plugin,
  H3Plugin,
  H4Plugin,
  ItalicPlugin,
} from '@platejs/basic-nodes/react';
import { IndentPlugin } from '@platejs/indent/react';
import { LinkRules } from '@platejs/link';
import { LinkPlugin } from '@platejs/link/react';
import { BulletedListRules, OrderedListRules } from '@platejs/list';
import { ListPlugin } from '@platejs/list/react';
import type { TLinkElement } from 'platejs';
import { KEYS } from 'platejs';
import {
  ParagraphPlugin,
  PlateElement,
  createPlatePlugin,
  type PlateElementProps,
} from 'platejs/react';

import { BlockList } from '../ui/block-list';
import { FixedToolbar } from '../ui/fixed-toolbar';
import { H2Element, H3Element, H4Element } from '../ui/heading-node';
import { LinkFloatingToolbar } from '../ui/link-toolbar';
import { ParagraphElement } from '../ui/paragraph-node';
import { RichTextToolbarButtons } from '../ui/richtext-toolbar-buttons';
import { KeyboardShortcutsKit } from './plugins/keyboard-shortcuts-kit';
import { listShortcuts } from './plugins/list-shortcuts';
import { altShortcut, isAltGraphEvent } from './plugins/shortcut-keys';

/** A link in the text editor: the URL is edited in the floating toolbar. */
function TextLinkElement(props: PlateElementProps<TLinkElement>) {
  return (
    <PlateElement
      {...props}
      as="a"
      className="text-primary underline underline-offset-4"
      attributes={{
        ...props.attributes,
        href: props.element.url,
      }}
    >
      {props.children}
    </PlateElement>
  );
}

const headingRules = {
  inputRules: [HeadingRules.markdown()],
  rules: { break: { empty: 'reset' as const } },
};

/** The blocks that can be list items, and be indented. */
const textBlocks = [KEYS.p, KEYS.h2, KEYS.h3, KEYS.h4];

/**
 * The plugins of the text editor: paragraphs, headings from level 2 to 4,
 * bulleted and numbered lists, links, and bold and italic text, with a fixed
 * toolbar. It edits what `htmlToValue` and `valueToHtml` convert, for the
 * rich text fields of content.
 */
export const RichTextEditorKit = [
  ParagraphPlugin.configure({
    node: { component: ParagraphElement },
    shortcuts: { toggleParagraph: { ignoreEventWhen: isAltGraphEvent } },
  }),
  H2Plugin.configure({
    ...headingRules,
    node: { component: H2Element },
    shortcuts: { toggle: altShortcut('mod+alt+2') },
  }),
  H3Plugin.configure({
    ...headingRules,
    node: { component: H3Element },
    shortcuts: { toggle: altShortcut('mod+alt+3') },
  }),
  H4Plugin.configure({
    ...headingRules,
    node: { component: H4Element },
    shortcuts: { toggle: altShortcut('mod+alt+4') },
  }),
  BoldPlugin.configure({
    inputRules: [
      BoldRules.markdown({ variant: '*' }),
      BoldRules.markdown({ variant: '_' }),
    ],
  }),
  ItalicPlugin.configure({
    inputRules: [
      ItalicRules.markdown({ variant: '*' }),
      ItalicRules.markdown({ variant: '_' }),
    ],
  }),
  LinkPlugin.configure({
    inputRules: [
      LinkRules.markdown(),
      LinkRules.autolink({ variant: 'paste' }),
      LinkRules.autolink({ variant: 'space' }),
      LinkRules.autolink({ variant: 'break' }),
    ],
    render: {
      node: TextLinkElement,
      afterEditable: () => <LinkFloatingToolbar />,
    },
  }),
  IndentPlugin.configure({
    inject: { targetPlugins: textBlocks },
    options: { offset: 24 },
  }),
  ListPlugin.configure({
    inputRules: [
      BulletedListRules.markdown({ variant: '-' }),
      BulletedListRules.markdown({ variant: '*' }),
      OrderedListRules.markdown({ variant: '.' }),
      OrderedListRules.markdown({ variant: ')' }),
    ],
    inject: { targetPlugins: textBlocks },
    render: { belowNodes: BlockList },
    shortcuts: listShortcuts,
  }),
  ...KeyboardShortcutsKit,
  createPlatePlugin({
    key: 'richtext-toolbar',
    render: {
      beforeEditable: () => (
        <FixedToolbar className="rounded-t-md">
          <RichTextToolbarButtons />
        </FixedToolbar>
      ),
    },
  }),
];
