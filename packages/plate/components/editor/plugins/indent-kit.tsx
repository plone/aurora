import { IndentPlugin } from '@platejs/indent/react';
import { KEYS } from 'platejs';

import { getIndentStyle } from './indent-style';

export const IndentKit = [
  IndentPlugin.configure({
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
