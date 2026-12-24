import { KEYS, type TElement } from 'platejs';
import {
  BlockPlaceholderPlugin,
  useEditorPlugin,
  usePluginOption,
} from 'platejs/react';

import { useTranslation } from './i18n';

const TEXT_PLACEHOLDER = 'Type text, or / to insert a block';

/**
 * The props of a block that shows a placeholder. The plugin's own version
 * shows the text of the options as it is: this one translates it as it
 * renders, so it follows the language.
 */
const usePlaceholderProps = ({ element }: { element?: TElement }) => {
  const { t } = useTranslation();
  const { getOption } = useEditorPlugin(BlockPlaceholderPlugin);
  const placeholder = usePluginOption(
    BlockPlaceholderPlugin,
    'placeholder',
    element as TElement,
  );
  if (!placeholder) return;

  return {
    className: getOption('className'),
    placeholder:
      placeholder === TEXT_PLACEHOLDER
        ? // Shared with the empty lines of the accordion's panels
          t('plate.accordion.textPlaceholder', {
            defaultValue: TEXT_PLACEHOLDER,
          })
        : placeholder,
  };
};

export const BlockPlaceholderKit = [
  BlockPlaceholderPlugin.configure({
    options: {
      className:
        'before:absolute before:left-1/2 before:block before:w-full before:max-w-(--block-width) before:-translate-x-1/2 before:cursor-text before:text-muted-foreground/80 before:content-[attr(placeholder)]',
      placeholders: {
        [KEYS.p]: TEXT_PLACEHOLDER,
      },
      query: ({ path }) => {
        return path.length === 1;
      },
    },
    inject: { nodeProps: { transformProps: usePlaceholderProps } },
  }),
];
