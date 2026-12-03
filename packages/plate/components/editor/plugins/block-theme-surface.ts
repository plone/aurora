type Style = Record<string, unknown>;

/**
 * A block whose style sets both `--theme-color` and `--theme-foreground-color`,
 * the background and the text colour of volto-light-theme's block themes, is
 * a block theme. It gets `data-surface="block"`: in Aurora, `@plone/layout`'s
 * `content.css` maps the theme onto the block's element and paints it. In
 * Volto the attribute does nothing.
 */
export const toSurfaceAttribute = (
  style: Style,
): { 'data-surface'?: 'block' } =>
  style['--theme-color'] && style['--theme-foreground-color']
    ? { 'data-surface': 'block' }
    : {};

// The block theme properties a preset may leave out.
const OPTIONAL_THEME_PROPERTIES = [
  '--theme-low-contrast-foreground-color',
  '--theme-high-contrast-color',
  '--theme-accent-color',
  '--theme-accent-foreground-color',
];

/**
 * For a block theme, sets every optional property the style leaves out to
 * `initial`: a custom property set to `initial` is the guaranteed-invalid
 * value, so `@plone/layout`'s fallbacks apply instead of the values a block
 * theme around the block inherits. Other styles are returned unchanged.
 */
export const completeSurfaceStyle = (style: Style): Style => {
  if (!toSurfaceAttribute(style)['data-surface']) return style;
  return {
    ...Object.fromEntries(
      OPTIONAL_THEME_PROPERTIES.filter((name) => !style[name]).map((name) => [
        name,
        'initial',
      ]),
    ),
    ...style,
  };
};

/*
 * On a block theme's element, Aurora sets `--background`, `--foreground`,
 * `--card`, `--card-foreground` and `--muted-foreground` from the theme, and
 * `@plone/theming` derives `--border`, `--input` and `--muted` from them. A
 * value that points at one of them is a cycle: the browser drops it and the
 * block loses its colours. The values can point at the roles, such as
 * `--primary`, which are re-pointed on the block's children only.
 */
const CYCLIC_THEME_REFERENCE =
  /var\(\s*(--(?:background|foreground|card|card-foreground|border|input|muted|muted-foreground))\s*[,)]/g;

/** The tokens a block theme's values point at that would make a cycle. */
export const findCyclicThemeReferences = (style: Style) =>
  Object.values(style).flatMap((value) =>
    typeof value === 'string'
      ? Array.from(value.matchAll(CYCLIC_THEME_REFERENCE), (match) => match[1])
      : [],
  );

const warnedThemes = new Set<string>();

/** Warns once per distinct style whose values make a cycle. */
export const warnOfCyclicThemeReferences = (style: Style) => {
  const references = findCyclicThemeReferences(style);
  if (!references.length) return;
  const key = JSON.stringify(style);
  if (warnedThemes.has(key)) return;
  warnedThemes.add(key);
  // eslint-disable-next-line no-console
  console.warn(
    `A block theme points at ${references.join(', ')}, which Aurora sets from the theme itself: in Aurora the block theme's values must point at a role such as --primary, or a colour.`,
    style,
  );
};
