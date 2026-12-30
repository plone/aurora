import type { StyleDefinition } from '@plone/types';

/** A name as a CSS string, so any theme name is a valid attribute value. */
const toCssString = (name: string) =>
  `'${name.replace(
    /[^\w -]/gu,
    (character) => `\\${character.codePointAt(0)!.toString(16)} `,
  )}'`;

/**
 * The CSS that joins consecutive blocks with the same block theme into one
 * band. CSS can't compare the attributes of two siblings, so there is a pair
 * of rules for each theme. They only mark the blocks: `styles/content.css`
 * gives every other block theme the room of a change of theme.
 */
export const getBlockThemeStyles = (
  themes: readonly Pick<StyleDefinition, 'name'>[] = [],
) => {
  if (!themes.length) return '';
  const blocks = themes.map(
    ({ name }) =>
      `[data-surface='block'][data-style-theme=${toCssString(name)}]`,
  );
  const before = blocks.map((block) => `${block} + ${block}`);
  const after = blocks.map((block) => `${block}:has(+ ${block})`);

  return `@layer plone-content {
  :where(${before.join(', ')}) { --block-theme-join-before: 0; }
  :where(${after.join(', ')}) { --block-theme-join-after: var(--block-gap); }
}`;
};
