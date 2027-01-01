import { BaseIndentPlugin } from '@platejs/indent';
import { KEYS } from 'platejs';

import { getIndentStyle } from './indent-style';

export const BaseIndentKit = [
  BaseIndentPlugin.configure({
    inject: {
      nodeProps: { transformStyle: getIndentStyle },
      targetPlugins: [
        ...KEYS.heading,
        KEYS.p,
        KEYS.blockquote,
        KEYS.codeBlock,
        KEYS.toggle,
      ],
    },
    options: {
      offset: 24,
    },
  }),
];
