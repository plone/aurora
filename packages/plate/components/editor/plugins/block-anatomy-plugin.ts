import { PLONE_BLOCK_TYPE, resolveBlockAnatomy } from '@plone/helpers';
import config from '@plone/registry';
import type { BlockConfigBase, PlateBlockConfigBase } from '@plone/types';
import { createSlatePlugin, ElementApi, type TElement } from 'platejs';
import { toPlatePlugin } from 'platejs/react';

export const BLOCK_ANATOMY_KEY = 'blockAnatomy';

type BlockAnatomyElement = TElement & {
  '@type'?: unknown;
};

const getElementBlockType = (element: TElement) => {
  if (element.type === PLONE_BLOCK_TYPE) {
    const blockType = (element as BlockAnatomyElement)['@type'];
    return typeof blockType === 'string' ? blockType : undefined;
  }

  return typeof element.type === 'string' ? element.type : undefined;
};

/**
 * What an element that wraps a block says about it, such as the wrapper that
 * the editor puts around a block to drag it: the block's type, as in the
 * block's own `data-block-type`, and the list style type of a paragraph that
 * is a list item, as in its `data-list-style-type`.
 *
 * A wrapped block is no sibling of the next block anymore. With these, a
 * theme can still write a rule about a block that follows another one, as a
 * rule about their wrappers, without `:has()`.
 */
export const getWrappedBlockAttributes = (element: TElement) => {
  const { listStyleType } = element as { listStyleType?: unknown };

  return {
    'data-wrapped-block-type': getElementBlockType(element),
    'data-wrapped-list-style-type':
      typeof listStyleType === 'string' ? listStyleType : undefined,
  };
};

const getElementAnatomyConfig = (element: TElement, blockType?: string) => {
  if (element.type === PLONE_BLOCK_TYPE) {
    if (!blockType) return undefined;

    const blocksConfig = (config.blocks as Record<string, unknown>)
      .blocksConfig as Record<string, BlockConfigBase> | undefined;

    return {
      category: blocksConfig?.[blockType]?.category,
      type: blockType,
    };
  }

  if (!blockType) return undefined;

  const plateBlocksConfig = (config.blocks as Record<string, unknown>)
    .plateBlocksConfig as Record<string, PlateBlockConfigBase> | undefined;
  const blockConfig = plateBlocksConfig?.[blockType];

  if (!blockConfig) return undefined;

  return {
    category: blockConfig.category,
    type: blockType,
  };
};

export const BaseBlockAnatomyPlugin = createSlatePlugin({
  key: BLOCK_ANATOMY_KEY,
  inject: {
    isBlock: true,
    nodeProps: {
      transformProps: ({ element, props }) => {
        if (!element || !ElementApi.isElement(element)) {
          return props;
        }

        const blockType = getElementBlockType(element);
        const blockConfig = getElementAnatomyConfig(element, blockType);

        if (!blockConfig) return props;

        const anatomy = resolveBlockAnatomy({
          type: blockConfig.type,
          category: blockConfig.category,
        });

        // Indent-list items are paragraphs with a `listStyleType`; expose it
        // so content styles can target list blocks without inspecting markup.
        const listStyleType = (element as { listStyleType?: unknown })
          .listStyleType;

        return {
          ...props,
          ...anatomy.dataAttributes,
          ...(typeof listStyleType === 'string' && {
            'data-list-style-type': listStyleType,
          }),
          className: [props.className, anatomy.className]
            .filter((value): value is string => !!value)
            .join(' '),
        };
      },
    },
  },
});

export const BlockAnatomyPlugin = toPlatePlugin(BaseBlockAnatomyPlugin);
