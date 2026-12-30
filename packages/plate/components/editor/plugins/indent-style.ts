/**
 * The style of an indented block: its indent is a left margin. A block theme
 * is painted on the whole element, so `@plone/layout` turns the margin off
 * there, with `--block-indent-margin`, and moves the content inside the colour
 * instead, by `--block-indent`.
 */
export const getIndentStyle = ({ value }: { value?: string }) =>
  ({
    '--block-indent': value,
    marginLeft: `var(--block-indent-margin, ${value})`,
    // Plate types the style as a DOM one, but uses it as a React one.
  }) as unknown as CSSStyleDeclaration;
