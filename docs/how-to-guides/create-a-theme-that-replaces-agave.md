---
myst:
  html_meta:
    "description": "Create your own Plone Aurora theme in plain CSS that replaces Agave, with the token contract of @plone/theming."
    "property=og:description": "Create your own Plone Aurora theme in plain CSS that replaces Agave, with the token contract of @plone/theming."
    "property=og:title": "Create a theme that replaces Agave"
    "keywords": "Plone Aurora, theme, Agave, plain CSS, tokens, token contract, without Tailwind"
---

# Create a theme that replaces Agave

This guide shows you how to create a theme that replaces Agave, the default theme of Plone Aurora.
You write it in plain CSS, without Tailwind CSS.
Your theme sets values for the token contract of `@plone/theming`, styles the blocks, and decorates the page frame.
The framework provides the rest.

If you want to keep Agave's rules and change only some of them, create a theme on top of Agave instead, as {doc}`create-a-theme-on-top-of-agave` shows.
{doc}`../conceptual-guides/theming` explains how the parts of a theme fit together.

(theme-replace-agave-package-label)=

## Create the package

Create an add-on with the {term}`cookieplone` generator, as {doc}`../get-started/create-package` shows.
Add the theming package to its dependencies.

```shell
pnpm --filter <theme-name> add @plone/theming
```

Your theme's styles live in three files:

- {file}`styles/tokens.css` holds the token values.
  The app loads it in both the Public UI and the editor, after the token contract.
- {file}`styles/content.css` holds the block styles.
  The app loads it in both the Public UI and the editor.
- {file}`styles/publicui.css` holds the page frame's decoration.
  The app loads it in the Public UI only.

{doc}`../conceptual-guides/add-on-styles-loader` explains how the app loads these files.

(theme-replace-agave-register-label)=

## Replace Agave with your theme

The official add-ons of `@plone/aurora` include `@plone/agave`, last in the list.
Filter it out of the list in your project's {file}`registry.config.ts`, and add your theme.

```ts
// registry.config.ts
import { addons as auroraAddons } from '@plone/aurora/registry.config';

const addons = [
  ...auroraAddons.filter((addon) => addon !== '@plone/agave'),
  '<theme-name>',
];

export { addons };
```

{doc}`register-an-add-on` shows the other ways to register an add-on.

(theme-replace-agave-nothing-label)=

## Start from no theme

Before you write any CSS, build the app without Agave and your theme.
The page is already readable.
`@plone/theming` provides neutral default values for the token contract, and a minimal base: the page's colors and fonts.
`@plone/layout` provides the frame: the header, the content area, the footer, the spacing between blocks, and the block widths.
The page looks like plain HTML in a system font, laid out correctly.

Your theme starts from this and only changes what you want to look different.

(theme-replace-agave-values-label)=

## Set the token values

Set your values in {file}`styles/tokens.css`, on `:where(.app-slot, .content-area)`.
`.app-slot` wraps the Public UI.
`.content-area` wraps the content in the Public UI and the editor.
So the values reach the visitor's page and the editor's content, and never the interface of the CMSUI, which keeps its own look.

```css
/* packages/<theme-name>/styles/tokens.css */
:where(.app-slot, .content-area) {
  --background: #fdfaf3;
  --foreground: #1c1b19;
  --brand: #b0154f;
  --primary: #2b4c7e;
  --ring: #2b4c7e;
  --border-mix: 20%;
  --gutter: 2.5rem;
  --block-spacing: 2rem;
  --default-container-width: 800px;
}
```

Set only values.
{doc}`../reference/theme-tokens` lists every token of the contract, with its default.
These are the ones to start with:

- `--background` and `--foreground` are the page's colors.
- `--brand` is the site's brand color, used for links and the current item.
- `--primary` and `--primary-foreground` are the fill of the main action, such as the submit button, and the color of the text on it.
  Set a role once and it reaches the header, the footer, cards, and callouts.
- `--ring` is the focus ring.
  Without Agave, only some parts of the framework read it, such as the search field and widget and the plate styles, so set it to a color that stands out.
- `--gutter`, `--block-spacing`, and the container widths set the room around the content.

- `--radius` is the corner radius, and `--ring-width` is the thickness of the focus ring.

The contract has two font tokens.
Set them on the same pair, so the page, the editor's content, and the overlays inherit them:

```css
/* packages/<theme-name>/styles/tokens.css */
:where(.app-slot, .content-area) {
  --font-body: 'Source Serif 4', Georgia, serif;
  --font-heading: 'Source Serif 4', Georgia, serif;
  --radius: 0.25rem;
  --ring-width: 3px;
}
```

Do not declare the derived tokens, `--border`, `--input`, `--muted`, and `--muted-foreground`.
The contract recomputes them on every surface from its own colors.
Change the mix knobs instead, `--border-mix`, `--muted-mix`, and `--muted-foreground-mix`.

(theme-replace-agave-blocks-label)=

## Style blocks

Style the blocks in {file}`styles/content.css`, as {doc}`style-blocks-in-a-theme` shows.
Prefer setting a block hook, when the block reads one, over overriding a property.
Set the hooks with your other values, in {file}`styles/tokens.css`.
{ref}`theme-tokens-hooks-label` lists the hooks.

```css
/* packages/<theme-name>/styles/tokens.css */
:where(.content-area) {
  --block-callout-background: #f3e8d2;
}
```

```css
/* packages/<theme-name>/styles/content.css */
:where(.content-area .slate-blockquote > .block-inner-container) {
  border-left-color: var(--brand);
}
```

Set every property your rules rely on, such as margins and list styles.
Without Tailwind, no reset sits under your theme unless you add one.
If you want one, import the plain reset of `@plone/theming` in {file}`styles/publicui.css`, as the next section shows.

(theme-replace-agave-frame-label)=

## Decorate the page frame

Style the header, the footer, and the rest of the page frame in {file}`styles/publicui.css`, inside the `custom` cascade layer.
The `custom` layer sits above the layer that holds the frame's own rules, `plone-layout`.
Your rules win over the frame's, whatever the specificity and the order of the files.

```css
/* packages/<theme-name>/styles/publicui.css */
@import '@plone/theming/styles/reset.css';

@layer custom {
  :where(#footer .section) {
    padding-block: 3rem;
  }
}
```

The `@import` is optional.
It adds a plain reset in the `base` layer.

(theme-replace-agave-surfaces-label)=

### Give the header its own colors

The header and the footer are surfaces: regions with their own colors, marked with a `data-surface` attribute.
Set a surface's `--background` and `--foreground`.
The contract then recomputes its lines, fills, and muted text from them, so a dark header gets lines that fit it.

`@plone/layout` paints the header and the footer with their own `--background` and `--foreground`.
Setting the two tokens is enough.
The same works for the footer.

```css
/* packages/<theme-name>/styles/publicui.css */
@layer custom {
  :where(#header) {
    --background: #1c1b19;
    --foreground: #fdfaf3;
    --brand: #f2b8c6;
  }
}
```

The roles, such as `--primary` and `--ring`, are not recomputed per surface.
The same is true of `--brand`, which colors links and the current item.
If a role or `--brand` doesn't stand out on a dark surface, set it on the surface too.
This is also needed when a role refers to another token, such as `--primary: var(--foreground)`.
A reference resolves where it is declared, so the surface would inherit the page's color.

Blocks are different.
A block with its own colors is a block theme: the framework sets its colors from the block theme properties, paints it, and points the roles and `--brand` of its children at the theme's colors.
{ref}`theming-block-themes-label` explains them.

(theme-replace-agave-specificity-label)=

## Override with any selector

The selectors of the frame styles of `@plone/layout` and `@plone/publicui`, of their slot and view CSS Modules, and of `@plone/agave` have zero specificity, because each one is wrapped in `:where()`.
The block content styles follow the same convention.
A rule of your theme in a layer above wins, whatever its specificity.
In the same layer, source order decides, and your theme wins because it loads after.
You don't need long selectors or `!important`.

If another theme may build on yours, wrap your own selectors in `:where()` too, as the examples in this guide do.
Then your rules are as easy to override as the framework's.
The Aurora repository enforces this with stylelint's `selector-max-specificity` rule, in `@plone/agave`, `@plone/layout`, and `@plone/publicui`.
You can add the same rule to your theme's stylelint configuration.

(theme-replace-agave-overlays-label)=

## Keep `.app-slot` open

Overlays in the Public UI, such as menus and popovers, render inside `.app-slot`.
So they take your theme's tokens, font, and line height.

Do not set `transform`, `translate`, `rotate`, `scale`, `filter`, `backdrop-filter`, `perspective`, `contain`, `container-type`, or `will-change` of those, or an `overflow` other than `visible` on `.app-slot`.
The first ones make `.app-slot` the containing block of `position: fixed` overlays.
`overflow` then clips them.

(theme-replace-agave-toolbar-label)=

## Leave the toolbar neutral

The editing toolbar renders inside a shadow root, outside `.app-slot`.
It keeps a neutral look, and your token values don't reach it.
If you need to change it, set the `--plone-toolbar-*` custom properties, such as `--plone-toolbar-background`, or style its parts.
Set the properties on `:root` in {file}`styles/publicui.css`.
They change the toolbar in the Public UI only, because the CMSUI renders the same toolbar without your {file}`publicui.css`.

```css
/* packages/<theme-name>/styles/publicui.css */
:root {
  --plone-toolbar-background: #1c1b19;
}

@layer custom {
  :where(#toolbar)::part(toolbar-button) {
    border-radius: 0;
  }
}
```

The parts are `toolbar`, `toolbar-buttons`, `toolbar-region`, `toolbar-button`, and `popover`.
A part takes no descendant selectors, and the host page's rules win over the shadow root's own, so prefer a custom property where one exists.

(theme-replace-agave-tailwind-label)=

## Add Tailwind

Your theme doesn't need Tailwind.
If you want its utilities, or shadcn components, opt in from {file}`styles/publicui.css`.
Import the Tailwind integration of `@plone/theming` first.
It maps the token contract to Tailwind, so `bg-primary` follows your values.

```css
/* packages/<theme-name>/styles/publicui.css */
@import '@plone/theming/styles/tailwind.css';
```

Remove the `reset.css` import that you added earlier, because Tailwind's preflight is the reset.
Declare `tailwindcss` in your add-on's `dependencies`.
{doc}`add-tailwind` shows each of the steps.

(theme-replace-agave-check-label)=

## Check the theme

Run the app and check your theme in the Public UI and in the editor.

- Open a page.
  The colors, the font, and the room around the content are yours.
- Open the same page in the editor.
  The blocks look the same as in the Public UI.
- Open a menu, such as the language switcher's, on a multilingual site.
  It takes your colors and font.
- Move the focus with the keyboard into the header and the footer.
  The focus ring stands out from each band.

The acceptance project `no-agave` of the Aurora repository checks the Public UI without Agave, with a plain theme that sets the values of the contract.
Its tests are in {file}`packages/publicui/acceptance/no-agave`, and its plain theme is in the {file}`fixtures` folder next to them.
