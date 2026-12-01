---
myst:
  html_meta:
    'description': 'How theming works in Plone Aurora: the token contract, cascade layers, zero specificity, surfaces, overlays, and the toolbar.'
    'property=og:description': 'How theming works in Plone Aurora: the token contract, cascade layers, zero specificity, surfaces, overlays, and the toolbar.'
    'property=og:title': 'Theming in Plone Aurora'
    'keywords': 'Plone Aurora, theming, theme, tokens, Agave, cascade layers, Tailwind CSS'
---

# Theming in Plone Aurora

A Plone Aurora theme is an add-on that sets values for a fixed set of CSS custom properties, the token contract.
The framework reads the tokens.
It never reads the theme.
This page explains who owns what, how a theme loads, and the rules that keep a theme's rules in control of the page.

(theming-packages-label)=

## Which package owns what

Five kinds of package take part.

| Package                            | Owns                                                                                                                                                                             | Does not own                       |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| `@plone/theming`                   | The token contract: names, neutral defaults, the cascade layer order, and the entry files. A minimal base: page colors and fonts.                                                | Skins, typography, or any look.    |
| `@plone/layout`                    | The page frame: the header, the footer, the content area, and the focus ring. It reads the contract tokens, and keeps its own fallbacks. It sets `--block-width` for each block. | The values of the contract tokens. |
| `@plone/plate` and `@plone/blocks` | The block styles, in the `plone-content` layer. They read the tokens, and own the block hooks, such as `--block-callout-background`.                                             | The values of the contract tokens. |
| `@plone/agave`                     | The default theme. It sets values, and declares its own tokens: palettes, scales, and block tokens.                                                                              | The names of the contract tokens.  |
| Your theme                         | An add-on registered after Agave, or instead of it.                                                                                                                              |                                    |

Without a theme, Aurora renders with the contract's defaults.
It looks like plain HTML in a system font, with the correct layout and a focus ring.

The contract is in {file}`packages/theming/styles/tokens.css`.
{doc}`../reference/theme-tokens` lists every token.

A token is in the contract only if a framework package reads it, or a theme must set it to drive the framework.
A token that only a theme reads stays in that theme.
Agave's `--header-background` and `--card-radius` are examples.

(theming-loading-label)=

## How a theme is loaded

The {doc}`styles loader <add-on-styles-loader>` reads three files from each add-on, in the add-on order.
It writes them into the `.plone` folder of your project.

| Add-on file                 | Loaded in                    | Output                      |
| --------------------------- | ---------------------------- | --------------------------- |
| {file}`styles/publicui.css` | The Public UI                | {file}`.plone/publicui.css` |
| {file}`styles/cmsui.css`    | The CMSUI                    | {file}`.plone/cmsui.css`    |
| {file}`styles/content.css`  | The Public UI and the editor | {file}`.plone/content.css`  |

Both UI loaders import {file}`.plone/content.css` first, inside the `plone-content` cascade layer.
The file must not declare a layer.
The loader assigns it.

`@plone/theming` has a {file}`styles/publicui.css` and a {file}`styles/cmsui.css`, and the loader loads them first.
Both import the token contract.
The Public UI one adds a minimal base, which Tailwind's preflight overrides when present.
The CMSUI one adds nothing else, because the CMSUI styles its own interface.

A theme sets its token values in {file}`styles/content.css`, so the Public UI and the editor's content get the same values.
It decorates the page frame in {file}`styles/publicui.css`.

(theming-layers-label)=

## Cascade layers

Aurora declares its cascade layer order in `config.settings.cssLayers` of `@plone/theming`.
The server sends it before any other stylesheet.
From the lowest to the highest priority:

1. `theme`
2. `base`
3. `components`
4. `plone-components`
5. `plone-content`
6. `plone-layout`
7. `utilities`
8. `custom`

| Layer              | Holds                                                                                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `theme`            | The token contract, and the dark values of Tailwind's entry.                                                                                            |
| `base`             | Resets, and the minimal base.                                                                                                                           |
| `components`       | Component styles, such as the icons and toasts the CMSUI loads. Tailwind's own `components` layer is here too.                                          |
| `plone-components` | The basic styles of `@plone/components`, in the nested `plone-components.base` layer.                                                                   |
| `plone-content`    | The block styles of every add-on, from {file}`styles/content.css`.                                                                                      |
| `plone-layout`     | The framework's own page frame. Its CSS Modules sit in the nested `plone-layout.modules` layer, which the frame styles directly in `plone-layout` beat. |
| `utilities`        | Utility classes, such as Tailwind's.                                                                                                                    |
| `custom`           | A theme's rules and a site's customizations.                                                                                                            |

A rule in a higher layer beats a rule in a lower layer, whatever the specificity and the load order.

The framework's page frame has its own layer, `plone-layout`, for one reason.
Framework rules and theme rules must never share a layer.
In one layer, source order decides, and a theme could lose to the framework by being loaded first.
With separate layers, a theme's rules in `custom` win by layer.

Agave puts its frame rules in `custom` too, so your theme's rules come after Agave's.

(theming-specificity-label)=

## Zero specificity

Every selector in the frame styles of `@plone/layout` and `@plone/publicui`, in their slot and view CSS Modules, and in `@plone/agave` is wrapped in `:where()`.
The block content styles follow the same convention, but no gate checks them.
The basic styles of `@plone/components` and the toolbar's styles are not wrapped, and have real specificity.
A selector in `:where()` has zero specificity.
The contract's own selector, `:where(:root)`, is the same.
A trailing pseudo-element, such as `::after`, stays outside the wrapper.

Stylelint enforces it with the `selector-max-specificity` rule set to `0,0,0`, in `@plone/agave`, `@plone/layout`, and `@plone/publicui`.
A test in each package checks the gate, in {file}`stylelint-gate.test.ts`.

Precedence therefore comes from the layers.
Within one file, it comes from source order: base rules before their state rules.
A theme overrides any framework or Agave rule with any selector.
It needs no `!important` and no longer selector.

Write your own rules the same way.
Wrap each selector in `:where()`, so a later add-on can override yours.

(theming-where-label)=

## Where a theme sets values

A theme sets its values on `:where(.app-slot, .content-area)`, the same pair of selectors every time.
The one exception is `--plone-toolbar-width` and the other `--plone-toolbar-*` properties.
Set them on `:root`, because the toolbar and the page's margin read them outside `.app-slot`.

- `.app-slot` wraps the header, the content, and the footer in the Public UI.
  It does not exist in the CMSUI.
- `.content-area` wraps the content in the Public UI and in the editor.

The values reach the Public UI and the editor's content.
They never reach the CMSUI's own interface, which keeps its own look.

Do not set the values on `:root` alone.
A value on `:root` reaches the CMSUI's interface too.
Agave sets its values on `.app-slot` and `.content-area`, and a value declared on an element beats an inherited one.
A value on `:root` loses to Agave's on those elements.
Do not set them on `.app-slot` alone either: the editor's content has no `.app-slot` above it.

The contract's defaults are plain values, never `var()` of another token.
A `var()` resolves where it is declared.
A default on `:root` that points at another token would not follow a theme that sets that token on `.app-slot`.
A theme that wants one token to follow another sets both.

Besides colors, the contract has a corner radius (`--radius`), a focus ring (`--ring-width`, `--ring-offset`), and two fonts (`--font-body`, `--font-heading`).
It has no shadow or spacing-scale tokens.
The Tailwind entry derives `rounded-sm` to `rounded-xl` from `--radius`, and `font-sans` from `--font-body`.

(theming-surfaces-label)=

## Surfaces and derived tokens

A surface is a region with its own `--background` and `--foreground`.
`.app-slot` and `.content-area` are surfaces.
So are the elements with a `data-surface` attribute.
The attribute has three values:

| Value    | Element                    | Set by                                                        | Its colors come from                                          |
| -------- | -------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------- |
| `header` | `#header`                  | `@plone/layout` and the Public UI routes                      | the theme, which sets `--background` and `--foreground` on it |
| `footer` | `#footer`                  | `@plone/layout` and the Public UI routes                      | the theme, which sets `--background` and `--foreground` on it |
| `block`  | a block with a block theme | the style fields of `@plone/plate`, or the block's own markup | the block theme: see {ref}`theming-block-themes-label`        |

Don't add other values.
To give a block its own colors, make it a block theme.

The framework paints `.app-slot`, the header, and the footer with their own `--background` and `--foreground`.
It sets the colors of a block theme from the block theme properties, and paints it.

### Derived tokens

Four tokens are derived: `--border`, `--input`, `--muted`, and `--muted-foreground`.
The contract computes them with `color-mix()` from the surface's own `--background` and `--foreground`.
So the lines, subtle fills, and muted text of a surface follow its colors with no extra rule.

Three knobs set the mix:

- `--border-mix`, for `--border` and `--input`
- `--muted-mix`, for `--muted`
- `--muted-foreground-mix`, for `--muted-foreground`

To change the derived tokens, tune the knobs.

The formula is declared on each surface itself, and a declaration on an element beats an inherited value in any layer.
So a `--border` set on `:where(.app-slot, .content-area)` loses to the formula on the header, the footer, and inside block themes.
To replace a derived token everywhere, set it on `:where(.app-slot, .content-area, [data-surface])`.

### Roles on the header and the footer

The role tokens are `--primary`, `--secondary`, `--accent`, `--ring`, and their `-foreground` pairs.
They belong to the theme, and the contract never recomputes them on the header and the footer.
A literal role set on `.app-slot` reaches them unchanged.

A role that refers to another token, such as `--primary: var(--foreground)`, resolves where it is declared.
On a dark header, it would keep the page's dark color.
Such a theme sets the role again on the header and the footer.

Agave shows the pattern.
It declares per-region role tokens on the slot, `--header-*` and `--footer-*`.
Each set has `primary`, `primary-foreground`, `secondary`, `secondary-foreground`, `accent`, `accent-foreground`, and `ring`.
They default to the page's roles.
The rule for each region assigns them to the roles, such as `--primary: var(--header-primary)` on `#header`.
{doc}`../how-to-guides/create-a-theme-on-top-of-agave` shows how to set them.

`--card` and `--popover` keep the page's values on the header and the footer.

(theming-block-themes-label)=

### Block themes

A block theme gives a block its own colors.
An editor picks one in the block's settings, or a theme's own block always has one.

A block theme sets the custom properties of the block themes of volto-light-theme, on the block's element.
Volto reads the same property names.

| Property                                                  | Required        | On the element, in Aurora                                                                                                                            |
| --------------------------------------------------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--theme-color`                                           | Yes             | `--background`                                                                                                                                       |
| `--theme-foreground-color`                                | Yes             | `--foreground`                                                                                                                                       |
| `--theme-low-contrast-foreground-color`                   | No              | `--muted-foreground`. Without it, derived.                                                                                                           |
| `--theme-high-contrast-color`                             | No              | `--card`, for what sits on the theme, such as a teaser. Without it, `--background`.                                                                  |
| `--theme-accent-color`, `--theme-accent-foreground-color` | No, Aurora only | `--brand`, `--primary`, and `--ring`, and their foregrounds, on the element's children. Without them, the theme's `--foreground` and `--background`. |

Without both required properties, the block is not a block theme.
A preset that sets only `--theme-color` does nothing in Aurora.

The element carries `data-surface="block"`.
The style fields of `@plone/plate` add it when the block's style sets both required properties.
A theme's own block sets the properties in its CSS, and adds the attribute in its markup.
A theme that only styles `data-style-theme` in its CSS gets no surface.

In Aurora, `@plone/layout` then does four things:

1. It maps the theme onto the element: `--background`, `--foreground`, `--muted-foreground`, `--card`, and `--card-foreground`.
   The contract recomputes `--border`, `--input`, and `--muted` there.
   So the element's own rules, and every block and component inside, follow the theme: lines, muted text, cards, and fills.
2. It paints the element with `--background`, and sets its text to `--foreground`.
   A block in the stack, such as a paragraph or a teaser, is a band: the whole width of the block, with the same room at the top as the gap below it, so its content sits inside the color.
   The next block in the stack gets room at its top, so it doesn't sit flush under the color.
   A block theme nested in another block is painted, without this room.
3. It points the roles at the theme, on the element's children.
   `--primary` and `--ring` follow `--brand`, which is `--theme-accent-color`, or the theme's foreground.
   `--secondary` and `--accent` are the theme's `--muted`.
4. It leaves the roles of the element itself as the page's.

Volto doesn't load {file}`content.css` of `@plone/layout`, and there the attribute does nothing.

#### What the values may point at

The theme's values resolve on the element, where `--background`, `--foreground`, `--card`, `--card-foreground`, `--border`, `--input`, `--muted`, and `--muted-foreground` are the theme's own.
A value that points at one of them is a cycle: the browser drops it, and the block loses its colors.
So the values never point at those tokens.

They may point at the roles, the brand, and any other token.
The roles and the brand are only re-pointed on the children, so on the element they are the page's:

```ts
{
  '--theme-color': 'var(--primary)',
  '--theme-foreground-color': 'var(--primary-foreground)',
}
```

A skin or a color mode then recolors every block that uses the theme.
The style fields warn in the console when a value points at one of the listed tokens.

A theme's own CSS that needs the colors around the block sets the values on a parent element, where they resolve against the page.
The Xmas alert does it: the `.slate-alert` block sets a tint of `--background`, and its inner box, the element, is painted with it.

#### Nested block themes

A block theme inside another one takes the outer theme's roles: there, `var(--primary)` is the outer theme's.
The style fields set every optional property that a preset leaves out to `initial`.
So a nested theme doesn't inherit the outer theme's optional values, and the fallbacks above apply.
A block theme in a theme's own CSS sets them itself, or sets them to `initial`.

#### Overlays and opt-out

Popovers and menus render in `.app-slot`, outside the block, and take the page's colors.

A block that paints its theme on a part of its own, such as an inner box with rounded corners, turns the band off.
It sets two hooks on the element, and paints the part with `--background` and `--foreground`, which there are the theme's:

```css
:where(.block-banner) {
  --block-theme-paint: transparent;
  --block-theme-spacing-before: 0;
}
```

The hooks aren't inherited, so the blocks inside keep the default.

(theming-focus-ring-label)=

### The focus ring

`@plone/layout` draws the focus ring: an outline of `--ring-width`, in `--ring`, offset by `--ring-offset`, on every `:focus-visible` element in the header, the footer, and the content area.
It is in the `plone-layout` layer, with zero specificity.
That layer is above `plone-components`, whose basic link styles remove the outline of every link, and below `utilities`.
So the `outline-none` and `ring-*` utilities of shadcn and Tailwind components win over it, and a component shows one indicator, not two.
Overlays, such as menus, keep their own focus styles.
A theme restyles the ring from `custom`, or only sets the three tokens.
Elements with `tabindex="-1"` get no ring, because script focuses them, such as `<main id="main">` after a skip link.

Names that Tailwind's utilities read stay out of the contract and out of a theme's slot.
`--radius-lg` or `--tracking-tight` on `.app-slot` would change every `rounded-lg` and `tracking-tight` under it.
That is why Agave's names are `--card-radius` and `--title-tracking`.

(theming-overlays-label)=

## Overlays

The Public UI renders its overlays inside `.app-slot`.
Menus, popovers, modals, and tooltips are overlays.
`PortalScope` in `@plone/layout` does it, and the Public UI mounts it around `.app-slot`.
An overlay then inherits the theme's values, font, and line height.

For this to work, do not set any of these on `.app-slot`:

- `transform`, `translate`, `rotate`, `scale`, `filter`, `backdrop-filter`, `perspective`
- `contain`, `container-type`
- `will-change` of those properties
- `overflow` other than `visible`

The first ones make `.app-slot` the containing block of `position: fixed` overlays.
`overflow` then clips them.

(theming-toolbar-label)=

## The toolbar

The editing toolbar renders in a shadow root, outside `.app-slot`.
It inherits values set outside `.app-slot`, such as on `:root`.
It stays neutral, in the Quanta palette, so the editing interface looks the same on every site.
Do not map it to the contract tokens.

A theme changes it in two ways.

**Shadow parts.**
Style them with `:where(#toolbar)::part(...)`.
These parts exist in the toolbar's markup:

- `toolbar`
- `toolbar-buttons`
- `toolbar-region`

These two get their `part` attribute at runtime, because the toolbar's plugs and react-aria render them:

- `toolbar-button`
- `popover`

A part takes no descendant selectors.
The host page's rules win over the shadow root's own.

**Custom properties.**
The toolbar reads these inside its shadow root.
Set them on `:root`.

- `--plone-toolbar-width`
- `--plone-toolbar-background`
- `--plone-toolbar-button-color`
- `--plone-toolbar-button-focus-outline`
- The variants `-hover`, `-active`, `-primary`, `-primary-hover`, `-primary-active`, and `-secondary-active` of `--plone-toolbar-button-background-color`
- `--plone-toolbar-button-background-secondary` and `--plone-toolbar-button-background-secondary-hover`

`--plone-toolbar-button-background-color` itself doesn't inherit.
Set it only through `:where(#toolbar)::part(toolbar-button)`.

Prefer a custom property when one exists for what you want to change.

(theming-tailwind-label)=

## Tailwind is optional

The contract imports nothing from Tailwind.
The files `tokens.css`, `publicui.css`, `cmsui.css`, and `reset.css` of `@plone/theming` are plain CSS.
A test checks it.

A theme opts in to Tailwind by importing the Tailwind entry of `@plone/theming` once, in the Public UI:

```css
@import '@plone/theming/styles/tailwind.css';
```

The entry maps the contract to Tailwind colors, so `bg-primary` follows the theme and every surface.
{doc}`../reference/theme-tokens-in-tailwind` lists the utilities.
{doc}`../how-to-guides/add-tailwind` shows how to add Tailwind to an add-on.

A theme without Tailwind can import an opt-in reset in the `base` layer instead:

```css
@import '@plone/theming/styles/reset.css';
```

Do not import it when you use Tailwind, because Tailwind's preflight is the reset.

The loader emits the `@source` entries for Tailwind only when a UI's stylesheet chain imports it.
The entries also need `tailwindcss` in the add-on's `dependencies` or `peerDependencies`.
Content styles are always plain CSS.

(theming-browsers-label)=

## Browser support

Aurora's styles use modern CSS without fallbacks.
They include cascade layers, `:where()`, `color-mix()`, container queries, and `light-dark()`.
Aurora targets the current versions of the major browsers.

(theming-dark-mode-label)=

## Dark mode

Dark mode is not switched on yet.
Agave defines dark values with `light-dark()`, and the Tailwind entry has dark values under `.dark`.
Nothing sets `data-mode="dark"` or the `dark` class, so the page is light.

## Next steps

- {doc}`../how-to-guides/create-a-theme-on-top-of-agave` extends Agave with your values, skins, and blocks.
- {doc}`../how-to-guides/create-a-theme-that-replaces-agave` builds a theme on the contract alone.
- {doc}`../how-to-guides/add-tailwind` adds Tailwind CSS to an add-on.
