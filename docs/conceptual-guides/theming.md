---
myst:
  html_meta:
    "description": "How theming works in Plone Aurora: the token contract, cascade layers, zero specificity, surfaces, overlays, and the toolbar."
    "property=og:description": "How theming works in Plone Aurora: the token contract, cascade layers, zero specificity, surfaces, overlays, and the toolbar."
    "property=og:title": "Theming in Plone Aurora"
    "keywords": "Plone Aurora, theming, theme, tokens, Agave, cascade layers, Tailwind CSS"
---

# Theming in Plone Aurora

A Plone Aurora theme is an add-on that sets values for a fixed set of CSS custom properties, the token contract.
The framework reads the tokens.
It never reads the theme.
This page explains who owns what, how a theme loads, and the rules that keep a theme's rules in control of the page.

(theming-packages-label)=

## Which package owns what

Five kinds of package take part.

| Package | Owns | Does not own |
|---|---|---|
| `@plone/theming` | The token contract: names, neutral defaults, the cascade layer order, and the entry files. A minimal base: page colors and fonts. | Skins, typography, or any look. |
| `@plone/layout` | The page frame: the header, the footer, the content area, and the focus ring. It reads the contract tokens, and keeps its own fallbacks. It sets `--block-width` for each block. | The values of the contract tokens. |
| `@plone/plate` and `@plone/blocks` | The block styles, in the `plone-content` layer. They read the tokens, and own the block hooks, such as `--block-callout-background`. | The values of the contract tokens. |
| `@plone/agave` | The default theme. It sets values, and declares its own tokens: palettes, scales, and block tokens. | The names of the contract tokens. |
| Your theme | An add-on registered after Agave, or instead of it. | |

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

| Add-on file | Loaded in | Output |
|---|---|---|
| {file}`styles/publicui.css` | The Public UI | {file}`.plone/publicui.css` |
| {file}`styles/cmsui.css` | The CMSUI | {file}`.plone/cmsui.css` |
| {file}`styles/content.css` | The Public UI and the editor | {file}`.plone/content.css` |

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

| Layer | Holds |
|---|---|
| `theme` | The token contract, and the dark values of Tailwind's entry. |
| `base` | Resets, and the minimal base. |
| `components` | Component styles, such as the icons and toasts the CMSUI loads. Tailwind's own `components` layer is here too. |
| `plone-components` | The basic styles of `@plone/components`, in the nested `plone-components.base` layer. |
| `plone-content` | The block styles of every add-on, from {file}`styles/content.css`. |
| `plone-layout` | The framework's own page frame. Its CSS Modules sit in the nested `plone-layout.modules` layer, which the frame styles directly in `plone-layout` beat. |
| `utilities` | Utility classes, such as Tailwind's. |
| `custom` | A theme's rules and a site's customizations. |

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

(theming-surfaces-label)=

## Surfaces and derived tokens

A surface is a region that sets its own `--background` and `--foreground`.
The header and the footer are surfaces.
So are a teaser and a callout.
`.app-slot` and `.content-area` are surfaces too.

The framework paints `.app-slot`, the header, and the footer with their own `--background` and `--foreground`.
A theme gives the header or the footer its own colors by setting the two tokens on it.
A teaser and a callout are painted by the block's or the theme's own styles.

An element with a `data-surface` attribute marks a surface.
Aurora sets it in these places:

| Value | Element | Set by |
|---|---|---|
| `header` | `#header` | `@plone/layout` and the Public UI routes |
| `footer` | `#footer` | `@plone/layout` and the Public UI routes |
| `card` | `.block-teaser__content` | the Teaser block of `@plone/blocks` |
| `callout` | the inner container of a callout | `@plone/plate` |

The attribute's value is free.
The contract's rule matches any `[data-surface]`.
Your own block can use its own value, such as `data-surface="banner"`.

Four tokens are derived: `--border`, `--input`, `--muted`, and `--muted-foreground`.
The contract recomputes them on every surface, with `color-mix()`, from that surface's own `--background` and `--foreground`.
A surface's lines, subtle fills, and muted text follow its colors with no extra rule.

Three knobs set the mix:

- `--border-mix`, for `--border` and `--input`
- `--muted-mix`, for `--muted`
- `--muted-foreground-mix`, for `--muted-foreground`

Tune the knobs to change the derived tokens.
That is the usual way.

The formula is declared on each `[data-surface]` element.
A declaration on an element beats an inherited value in any layer.
A `--border` set on `:where(.app-slot, .content-area)` therefore loses to the formula on the header, the footer, teasers, and callouts.
To replace a derived token everywhere, also set it on `[data-surface]`, or set it per surface.

The role tokens are different.
`--primary`, `--secondary`, `--accent`, `--ring`, and their `-foreground` pairs belong to the theme.
The contract never recomputes them per surface.
A theme that sets a literal value on `.app-slot` reaches every surface with it.

A role that aliases another token, such as `--primary: var(--foreground)`, resolves where it is declared.
A surface would inherit the page's color.
Such a theme must set the role again on each surface.

Agave shows the pattern.
It declares per-surface role tokens on the slot, for four surfaces:

- `--header-*`
- `--footer-*`
- `--card-*`, for teasers
- `--callout-*`

Each set has `primary`, `primary-foreground`, `secondary`, `secondary-foreground`, `accent`, `accent-foreground`, and `ring`.
They default to the page's roles.
The rule for each surface assigns them to the roles, such as `--primary: var(--header-primary)` on `#header`.
{doc}`../how-to-guides/create-a-theme-on-top-of-agave` shows how to set them.

`--card` and `--popover` keep the page's values on every surface.
The contract has a corner radius (`--radius`), a focus ring (`--ring-width`, `--ring-offset`), and two fonts (`--font-body`, `--font-heading`).
It has no shadow or spacing-scale tokens.
The Tailwind entry derives `rounded-sm` to `rounded-xl` from `--radius`, and `font-sans` from `--font-body`.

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
