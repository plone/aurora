import {
  createSlatePlugin,
  createTSlatePlugin,
  KEYS,
  TextApi,
  type Path,
  type PluginConfig,
  type TElement,
} from 'platejs';

import { withInnerBlocksFragment } from '../containers/fragment';
import { getElementPath } from '../element-path';
import { getAccordionContainerSpec } from './container';
import { normalizeAccordionNode } from './normalize';
import { DEFAULT_ACCORDION_OPTIONS } from './options';
import { accordionSettingsLevel, panelSettingsLevel } from './settings-levels';
import {
  ACCORDION_KEY,
  ACCORDION_PANEL_CONTENT_KEY,
  ACCORDION_PANEL_KEY,
  ACCORDION_PANEL_TITLE_KEY,
  type AccordionPluginOptions,
} from './types';

export type AccordionConfig = PluginConfig<
  typeof ACCORDION_KEY,
  AccordionPluginOptions
>;

/**
 * The accordion: a list of panels, each with a title and its own blocks.
 *
 * Configure it with `AccordionPlugin.configure({ options })`: the blocks a
 * panel can hold (`allowedBlocks`) and the
 * heading level of the titles (`headingLevel`).
 */
export const BaseAccordionPlugin = createTSlatePlugin<AccordionConfig>({
  key: ACCORDION_KEY,
  node: { isContainer: true, isElement: true },
  options: {
    ...DEFAULT_ACCORDION_OPTIONS,
    container: getAccordionContainerSpec,
    settings: accordionSettingsLevel,
  },
})
  .overrideEditor(({ editor, tf: { normalizeNode } }) => ({
    transforms: {
      normalizeNode(entry, options) {
        const [node, path] = entry;
        if (normalizeAccordionNode(editor, node, path)) return;
        return normalizeNode(entry, options);
      },
    },
  }))
  // Copying a block of a panel copies the block, not the accordion around it.
  .overrideEditor(withInnerBlocksFragment);

export const BaseAccordionPanelPlugin = createSlatePlugin({
  key: ACCORDION_PANEL_KEY,
  node: { isContainer: true, isElement: true, isStrictSiblings: true },
  options: { settings: panelSettingsLevel },
});

export const BaseAccordionPanelTitlePlugin = createSlatePlugin({
  key: ACCORDION_PANEL_TITLE_KEY,
  node: { isElement: true, isStrictSiblings: true },
});

const isEmptyParagraph = (element: TElement | undefined) =>
  !!element &&
  element.type === KEYS.p &&
  element.children.every((child) => TextApi.isText(child) && !child.text);

export const BaseAccordionPanelContentPlugin = createSlatePlugin({
  key: ACCORDION_PANEL_CONTENT_KEY,
  node: { isContainer: true, isElement: true, isStrictSiblings: true },
  inject: {
    isBlock: true,
    nodeProps: {
      // Marks the empty paragraphs of a panel, which the published view
      // doesn't show (see `styles/content.css`).
      transformProps: (options) => {
        const { editor, element, props } = options;
        if (!isEmptyParagraph(element)) return props;
        try {
          // The path the renderer gives the element: looking it up would
          // scan the document for every empty paragraph of the read-only
          // rendering.
          const path = getElementPath(
            editor,
            element!,
            (options as { path?: Path }).path,
          );
          const parent = path && editor.api.parent(path);
          if (parent?.[0].type !== ACCORDION_PANEL_CONTENT_KEY) return props;
        } catch {
          return props;
        }
        return { ...props, 'data-empty': 'true' };
      },
    },
  },
});
