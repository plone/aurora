import type { Value } from 'platejs';
import { KEYS } from 'platejs';

import { withThemeOf } from './volto-blocks';

/**
 * The `@type` of the code block of the `@plonegovbr/volto-code-block` add-on.
 */
export const VOLTO_CODE_BLOCK_TYPE = 'codeBlock';

/**
 * The languages of `@plonegovbr/volto-code-block` whose name differs from the
 * one the Plate code block uses. The others keep their name.
 */
const LANGUAGE_MAP: Record<string, string> = {
  plain: 'plaintext',
  jsx: 'javascript',
  tsx: 'typescript',
  xml: 'html',
};

const asString = (value: unknown) =>
  typeof value === 'string' ? value : undefined;

export const isVoltoCodeBlock = (block: Record<string, unknown>) =>
  block['@type'] === VOLTO_CODE_BLOCK_TYPE;

/**
 * Converts a block of the `@plonegovbr/volto-code-block` add-on, such as
 * `{ '@type': 'codeBlock', code, language, caption_title, caption_description }`,
 * to a Plate `code_block` node, with one `code_line` per line of code.
 *
 * The caption, if any, follows as paragraphs: the title in bold, then the
 * description. All of them get the theme of the block.
 *
 * The Plate code block has no equivalent for the `style`, `showLineNumbers`,
 * `wrapLongLines` and `lineNbr` settings, so they are dropped.
 *
 * Returns `[]` for any other block.
 */
export const migrateVoltoCodeBlock = (
  block: Record<string, unknown>,
): Value => {
  if (!isVoltoCodeBlock(block)) return [];

  const nodes: Value = [];

  const code = (asString(block.code) ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/\n+$/, '');
  if (code.trim()) {
    const language = asString(block.language);
    nodes.push({
      type: KEYS.codeBlock,
      ...(language ? { lang: LANGUAGE_MAP[language] ?? language } : {}),
      children: code.split('\n').map((line) => ({
        type: KEYS.codeLine,
        children: [{ text: line }],
      })),
    });
  }

  const captionTitle = asString(block.caption_title)?.trim();
  if (captionTitle) {
    nodes.push({
      type: KEYS.p,
      children: [{ text: captionTitle, bold: true }],
    });
  }

  const captionDescription = asString(block.caption_description)?.trim();
  if (captionDescription) {
    nodes.push({
      type: KEYS.p,
      children: [{ text: captionDescription }],
    });
  }

  return withThemeOf(block, nodes);
};
