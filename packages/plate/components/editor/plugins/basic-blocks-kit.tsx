import {
  BlockquoteRules,
  HeadingRules,
  HorizontalRuleRules,
} from '@platejs/basic-nodes';
import {
  BlockquotePlugin,
  H2Plugin,
  H3Plugin,
  H4Plugin,
  H5Plugin,
  H6Plugin,
  HorizontalRulePlugin,
} from '@platejs/basic-nodes/react';
import { ParagraphPlugin } from 'platejs/react';

import { BlockquoteElement } from '../../ui/blockquote-node';
import {
  H2Element,
  H3Element,
  H4Element,
  H5Element,
  H6Element,
} from '../../ui/heading-node';
import { HrElement } from '../../ui/hr-node';
import { ParagraphElement } from '../../ui/paragraph-node';
import { altShortcut, isAltGraphEvent } from './shortcut-keys';
import { outsideTitle } from './title';

export const BasicBlocksKit = [
  ParagraphPlugin.configure({
    node: { component: ParagraphElement },
    shortcuts: { toggleParagraph: { ignoreEventWhen: isAltGraphEvent } },
  }),
  H2Plugin.configure({
    inputRules: outsideTitle([HeadingRules.markdown()]),
    node: {
      component: H2Element,
    },
    rules: {
      break: { empty: 'reset' },
    },
    shortcuts: { toggle: altShortcut('mod+alt+2') },
  }),
  H3Plugin.configure({
    inputRules: outsideTitle([HeadingRules.markdown()]),
    node: {
      component: H3Element,
    },
    rules: {
      break: { empty: 'reset' },
    },
    shortcuts: { toggle: altShortcut('mod+alt+3') },
  }),
  H4Plugin.configure({
    inputRules: outsideTitle([HeadingRules.markdown()]),
    node: {
      component: H4Element,
    },
    rules: {
      break: { empty: 'reset' },
    },
    shortcuts: { toggle: altShortcut('mod+alt+4') },
  }),
  H5Plugin.configure({
    inputRules: outsideTitle([HeadingRules.markdown()]),
    node: {
      component: H5Element,
    },
    rules: {
      break: { empty: 'reset' },
    },
    shortcuts: { toggle: altShortcut('mod+alt+5') },
  }),
  H6Plugin.configure({
    inputRules: outsideTitle([HeadingRules.markdown()]),
    node: {
      component: H6Element,
    },
    rules: {
      break: { empty: 'reset' },
    },
    shortcuts: { toggle: altShortcut('mod+alt+6') },
  }),
  BlockquotePlugin.configure({
    inputRules: outsideTitle([BlockquoteRules.markdown()]),
    node: { component: BlockquoteElement },
    shortcuts: { toggle: { keys: 'mod+shift+period' } },
  }),
  HorizontalRulePlugin.configure({
    inputRules: outsideTitle([
      HorizontalRuleRules.markdown({ variant: '-' }),
      HorizontalRuleRules.markdown({ variant: '_' }),
    ]),
    node: { component: HrElement },
  }),
];
