---
myst:
  html_meta:
    'description': 'Reference for the token contract of @plone/theming: every custom property, its default, what reads it, and whether a theme sets it.'
    'property=og:description': 'Reference for the token contract of @plone/theming: every custom property, its default, what reads it, and whether a theme sets it.'
    'property=og:title': 'Theme tokens'
    'keywords': 'Plone Aurora, theme, tokens, custom properties, CSS, theming, contract'
---

# Theme tokens

This page lists every token of the contract of `@plone/theming`, the plain CSS half of the token reference.
{doc}`theme-tokens-in-tailwind` is the Tailwind half.
The contract is in {file}`packages/theming/styles/tokens.css`.
{doc}`../conceptual-guides/theming` explains how the tokens work.

Every token has a neutral default, so Aurora renders with no theme.
No token is therefore required.
The last column says what to do in a theme:

- **Set**: set it, because it gives the theme its identity.
- **Can set**: the default works, and you set it to change that part of the look.
- **Knob**: tune it instead of setting the tokens it drives.

Defaults are plain values.
A default is never a `var()` of another token.
The contract has no shadow or spacing-scale tokens.

(theme-tokens-where-label)=

## Where to set them

Set the values on `:where(.app-slot, .content-area)`, the same pair every time.
The exception is `--plone-toolbar-width` and the other `--plone-toolbar-*` properties.
Set them on `:root`, because the toolbar and the page's margin read them outside `.app-slot`.
The values then reach the Public UI and the editor's content, and never the CMSUI's own interface.
Set a value for the header or the footer on `#header` or `#footer`.
{ref}`theming-where-label` and {ref}`theming-surfaces-label` explain why.

```css
:where(.app-slot, .content-area) {
  --brand: #9e1b32;
  --primary: #9e1b32;
}
```

(theme-tokens-colors-label)=

## Color roles

The color tokens follow shadcn, with shadcn's meanings.
A component generated with the shadcn CLI works with any theme.
Each role has a `-foreground` token, the color of the text on it.

`--accent` is a subtle fill, not the brand color.
The brand color is `--brand`.

| Token                      | Default                  | Meaning                                                                           | Read by                                                                                         | Theme   |
| -------------------------- | ------------------------ | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------- |
| `--background`             | `hsl(0 0% 100%)`         | The page.                                                                         | The base, the header, the plate styles, search results, the Tailwind utilities                  | Set     |
| `--foreground`             | `hsl(222.2 84% 4.9%)`    | The text on the page.                                                             | The base, the header, the language switcher, search results                                     | Set     |
| `--card`                   | `hsl(0 0% 100%)`         | A raised surface, such as a card.                                                 | The Tailwind utilities                                                                          | Can set |
| `--card-foreground`        | `hsl(222.2 84% 4.9%)`    | The text on a card.                                                               | The Tailwind utilities                                                                          | Can set |
| `--popover`                | `hsl(0 0% 100%)`         | A floating surface, such as a menu or a popover.                                  | The language switcher's menu, the Tailwind utilities                                            | Can set |
| `--popover-foreground`     | `hsl(222.2 84% 4.9%)`    | The text on a popover.                                                            | The Tailwind utilities                                                                          | Can set |
| `--primary`                | `hsl(222.2 47.4% 11.2%)` | The fill of the main action, such as a primary button.                            | The plate styles, the search submit button, the Tailwind utilities                              | Set     |
| `--primary-foreground`     | `hsl(210 40% 98%)`       | The text on the main action.                                                      | The plate styles, the search submit button, the Tailwind utilities                              | Set     |
| `--secondary`              | `hsl(210 40% 96.1%)`     | The fill of a secondary action.                                                   | The Tailwind utilities                                                                          | Can set |
| `--secondary-foreground`   | `hsl(222.2 47.4% 11.2%)` | The text on a secondary action.                                                   | The Tailwind utilities                                                                          | Can set |
| `--accent`                 | `hsl(210 40% 96.1%)`     | A subtle fill for an item under the pointer or highlighted, such as a menu entry. | The plate styles, the language switcher's menu, the Tailwind utilities                          | Can set |
| `--accent-foreground`      | `hsl(222.2 47.4% 11.2%)` | The text on an accent fill.                                                       | The language switcher's menu, the Tailwind utilities                                            | Can set |
| `--destructive`            | `hsl(0 84.2% 60.2%)`     | A destructive action, or an error.                                                | The Tailwind utilities                                                                          | Can set |
| `--destructive-foreground` | `hsl(210 40% 98%)`       | The text on a destructive fill.                                                   | The Tailwind utilities                                                                          | Can set |
| `--ring`                   | `hsl(222.2 84% 4.9%)`    | The focus ring.                                                                   | The search field and widget, the search submit button, the plate styles, the Tailwind utilities | Set     |

`--card` and `--popover` keep the page's values on the header and the footer.
On a block theme's element, `--card` is `--theme-high-contrast-color`, or the theme's background.
Agave sets them to the page's `--background` and `--foreground`.

"The Tailwind utilities" means a utility that reads the token, such as `bg-card`.
No plain CSS rule of the framework reads the tokens with that entry alone.
Agave and the CMSUI read them through Tailwind.

(theme-tokens-derived-label)=

## Derived tokens and their knobs

The contract recomputes these four tokens on `:root`, `.app-slot`, `.content-area`, and every `[data-surface]` element.
Each is a `color-mix()` of the surface's own `--background` and `--foreground`.
They are a formula, not a default.

Do not set them.
Tune the knobs.
A value set on `:where(.app-slot, .content-area)` loses to the formula on the header, the footer, and inside block themes.
To replace one everywhere, set it on `:where(.app-slot, .content-area, [data-surface])`.

| Token                | Formula                                                      | Meaning                                            | Read by                                                                                                                           |
| -------------------- | ------------------------------------------------------------ | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `--border`           | `--border-mix` of `--foreground` in `--background`           | Dividers and borders.                              | The header, the language switcher, the search widget, the event details, search results, the plate styles, the Tailwind utilities |
| `--input`            | `var(--border)`                                              | The border of a form field.                        | Search results, the Tailwind utilities                                                                                            |
| `--muted`            | `--muted-mix` of `--foreground` in `--background`            | A subtle fill.                                     | The plate styles, search results, the Tailwind utilities                                                                          |
| `--muted-foreground` | `--muted-foreground-mix` of `--foreground` in `--background` | Text that recedes, such as descriptions and dates. | The plate styles, search results, the Tailwind utilities                                                                          |

The mix uses `in oklab`.

| Knob                     | Default | Drives                       | Theme |
| ------------------------ | ------- | ---------------------------- | ----- |
| `--border-mix`           | `12%`   | `--border`, and so `--input` | Knob  |
| `--muted-mix`            | `4%`    | `--muted`                    | Knob  |
| `--muted-foreground-mix` | `65%`   | `--muted-foreground`         | Knob  |

Nothing reads the knobs except the formula.

The role tokens, from `--primary` to `--ring` in the table above, are never recomputed on the header and the footer.
{ref}`theming-surfaces-label` explains how to give them their own roles.
On the children of a block theme's element, `@plone/layout` points them at the theme's colors.
{ref}`theming-block-themes-label` lists them.

(theme-tokens-brand-label)=

## Brand

| Token                | Default                  | Meaning                                             | Read by                                                                                             | Theme |
| -------------------- | ------------------------ | --------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ----- |
| `--brand`            | `hsl(222.2 47.4% 11.2%)` | The site's brand color: links and the current item. | The navigation, the language switcher, the plate styles, search results, the Tailwind `brand` color | Set   |
| `--brand-foreground` | `hsl(210 40% 98%)`       | The text on a brand fill.                           | Search results                                                                                      | Set   |

A theme may point `--primary` at `--brand`.
Set both on the same element, and again on any surface that changes `--brand`.
A `var()` resolves where it is declared.

(theme-tokens-layout-label)=

## Layout

The page frame and the block width settings read these tokens.
A block's width is one of the container widths.

| Token                       | Default   | Meaning                                                 | Read by                                                                                                                                                                             | Theme   |
| --------------------------- | --------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| `--layout-container-width`  | `1440px`  | The width of a block with the layout (wide) width.      | The content area, the container of `@plone/components`, the block width settings of `@plone/blocks` and `@plone/plate`                                                              | Can set |
| `--default-container-width` | `940px`   | The width of a block with the default width.            | The content styles and the content area of `@plone/layout`, the Public UI styles, the container of `@plone/components`, `@plone/blocks`, the block width settings of `@plone/plate` | Can set |
| `--narrow-container-width`  | `620px`   | The width of a block with the narrow width.             | The content styles and the content area of `@plone/layout`, the container of `@plone/components`, the block width settings of `@plone/blocks` and `@plone/plate`                    | Can set |
| `--gutter`                  | `1rem`    | The room on both sides of the page.                     | The header, the footer, the block stack                                                                                                                                             | Can set |
| `--content-spacing`         | `2rem`    | The room between the content and the header and footer. | The content area                                                                                                                                                                    | Can set |
| `--block-spacing`           | `1.25rem` | The default gap after a block.                          | The block stack                                                                                                                                                                     | Can set |
| `--plone-toolbar-width`     | `80px`    | The width the editing toolbar takes from the page.      | The Public UI styles, the toolbar, the CMSUI                                                                                                                                        | Can set |

The frame reads `--gutter` (in the header and the footer) and `--content-spacing` without a fallback.
That is why the contract declares them.
Only `--block-spacing`, and `--gutter` in the block stack, have a fallback.

(theme-tokens-shape-label)=

## Shape and focus ring

The Tailwind entry derives `rounded-sm` to `rounded-xl` from `--radius`.
The focus ring of `@plone/layout` reads `--ring-width` and `--ring-offset`.

| Token           | Default  | Meaning                                                                                                           | Read by                           | Theme   |
| --------------- | -------- | ----------------------------------------------------------------------------------------------------------------- | --------------------------------- | ------- |
| `--radius`      | `0.5rem` | The corner radius. `rounded-sm`, `rounded-md`, `rounded-lg`, and `rounded-xl` are 0.5, 0.75, 1, and 1.5 times it. | The Tailwind entry                | Can set |
| `--ring-width`  | `2px`    | The thickness of the focus ring.                                                                                  | The focus ring of `@plone/layout` | Can set |
| `--ring-offset` | `2px`    | The gap between an element and its focus ring.                                                                    | The focus ring of `@plone/layout` | Can set |

The focus ring is `outline: var(--ring-width) solid var(--ring)` on `:focus-visible` in the header, the footer, and the content area, except on `[tabindex='-1']`.
It has zero specificity, in the `plone-layout` layer, below `utilities`.
The `outline-none` and `ring-*` utilities of a component win over it.
{ref}`theming-focus-ring-label` explains why.

(theme-tokens-hooks-label)=

## Block hooks without a declaration

The contract declares no value for these hooks.
The framework reads each with a fallback, and that fallback is the default.
A theme sets one to change it.

| Hook                                                                                                                                                                      | Read by                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `--block-spacing-after`, `--block-background`                                                                                                                             | The block stack of `@plone/layout` (`--block-spacing-after` also in `@plone/plate` and `@plone/blocks`)                              |
| `--block-theme-paint`, `--block-theme-spacing-before`                                                                                                                     | The block themes of `@plone/layout`: `--block-theme-paint` paints the element, `--block-theme-spacing-before` is its room at the top |
| `--block-h1-spacing-before` to `--block-h6-spacing-before`, `--block-title-spacing-after`                                                                                 | `@plone/plate`                                                                                                                       |
| `--block-separator-color`, `--block-callout-background`, `--block-kbd-background`, `--block-mention-background`, `--block-highlight-color`, `--block-toc-highlight-color` | `@plone/plate`                                                                                                                       |
| `--block-float-max-size`                                                                                                                                                  | `@plone/blocks`                                                                                                                      |
| `--block-code-*`, `--block-table-*`                                                                                                                                       | `@plone/plate`                                                                                                                       |

`--block-spacing-after`, `--block-background`, `--block-theme-paint`, and `--block-theme-spacing-before` are registered with `inherits: false`.
A theme sets them on a block selector, such as `.block-callout`, not on `.content-area`.
The framework sets `--block-width` on sections and blocks, so a theme doesn't set it.

The header of {file}`packages/theming/styles/tokens.css` lists the hooks.
{doc}`../how-to-guides/style-blocks-in-a-theme` shows their defaults, and how a theme styles blocks.

(theme-tokens-fonts-label)=

## Fonts

| Token            | Default                       | Meaning                            | Read by                                             | Theme   |
| ---------------- | ----------------------------- | ---------------------------------- | --------------------------------------------------- | ------- |
| `--font-body`    | Tailwind's default sans stack | The font of the page and its text. | The base of the Public UI, the Tailwind `font-sans` | Can set |
| `--font-heading` | Tailwind's default sans stack | The font of `h1` to `h6`.          | The focus ring of `@plone/layout`                   | Can set |

The default of both is `ui-sans-serif, system-ui, sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol', 'Noto Color Emoji'`, the value of Tailwind's own `--font-sans`.
Nothing changes visually until a theme sets them.

The minimal base of the Public UI sets `font-family: var(--font-body)` on `html` and `font-family: var(--font-heading)` on the headings, in the `base` layer.
With Tailwind, `font-sans` and the preflight follow `--font-body`.
The names are not `--font-sans` or `--font-serif`, which are in Tailwind's namespace.
{ref}`theme-tokens-in-tailwind-names-label` lists the names a theme must not declare outside `@theme`.

(theme-tokens-toolbar-label)=

## Toolbar properties

The toolbar reads its own `--plone-toolbar-*` custom properties inside its shadow root.
`--plone-toolbar-width` is the only one the contract declares.
{ref}`theming-toolbar-label` lists the others and the shadow parts.

(theme-tokens-names-label)=

## Names that Tailwind owns

Tailwind builds its utilities from custom properties in some namespaces, such as `--color-*`, `--radius-*`, and `--spacing`.
A theme must not declare a custom property with a name that a Tailwind utility reads, such as `--radius-lg` or `--tracking-tight`, outside `@theme`.
Names that no utility reads, such as `--radius` and `--font-body`, are safe.
The contract's names stay out of them.
{ref}`theme-tokens-in-tailwind-names-label` lists the namespaces.
