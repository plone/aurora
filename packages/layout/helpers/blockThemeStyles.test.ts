import { describe, expect, it } from 'vitest';
import { getBlockThemeStyles } from './blockThemeStyles';

describe('getBlockThemeStyles', () => {
  it('has no rules without themes', () => {
    expect(getBlockThemeStyles()).toBe('');
    expect(getBlockThemeStyles([])).toBe('');
  });

  it('joins neighbours with the same theme, for each theme', () => {
    const grey = "[data-surface='block'][data-style-theme='grey']";
    const sand = "[data-surface='block'][data-style-theme='sand']";

    expect(getBlockThemeStyles([{ name: 'grey' }, { name: 'sand' }]))
      .toBe(`@layer plone-content {
  :where(${grey} + ${grey}, ${sand} + ${sand}) { --block-theme-join-before: 0; }
  :where(${grey}:has(+ ${grey}), ${sand}:has(+ ${sand})) { --block-theme-join-after: var(--block-gap); }
}`);
  });

  it('escapes the names', () => {
    expect(getBlockThemeStyles([{ name: "a'b\\c" }])).toContain(
      "[data-style-theme='a\\27 b\\5c c']",
    );
  });
});
