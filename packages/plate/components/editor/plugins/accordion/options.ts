import type { SlateEditor } from 'platejs';

import { ACCORDION_KEY, type AccordionPluginOptions } from './types';

export const DEFAULT_ACCORDION_OPTIONS: AccordionPluginOptions = {
  allowedBlocks: ['p', 'table', 'hr', 'image', 'teaser', 'listing'],
  headingLevel: 3,
};

/** The accordion plugin options, with the defaults for any missing one. */
export const getAccordionOptions = (
  editor: Pick<SlateEditor, 'getOptions'>,
): AccordionPluginOptions => {
  let options: Partial<AccordionPluginOptions> = {};
  try {
    options = editor.getOptions({ key: ACCORDION_KEY }) ?? {};
  } catch {
    // The editor has no accordion plugin.
  }

  return {
    allowedBlocks:
      options.allowedBlocks ?? DEFAULT_ACCORDION_OPTIONS.allowedBlocks,
    headingLevel:
      options.headingLevel ?? DEFAULT_ACCORDION_OPTIONS.headingLevel,
  };
};
