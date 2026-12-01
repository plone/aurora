---
myst:
  html_meta:
    "description": "An explanation of the add-ons styles loader in @plone/registry"
    "property=og:description": "An explanation of the add-ons styles loader in @plone/registry"
    "property=og:title": "Add-ons styles loader"
    "keywords": "Plone Aurora, @plone/registry, registry, add-ons, loader"
---

# Add-ons styles loader

Add-ons that are compatible with the `@plone/registry` may declare styles that should be loaded by the app.
The loader loads styles for the end user interface ({term}`Public UI`) part, which displays content to both authenticated and anonymous users, for the content management system user interface ({term}`CMSUI`) part of the app, and for the block content, which both of them render.

## Public UI styles

To load Public UI styles, create a file {file}`styles/publicui.css` at the root of your add-on package to serve as the entry point.
This file is a `.css` file containing the styles that you want your app to load for the Public UI.

## CMSUI styles

Similar to the Public UI, you can create a file {file}`styles/cmsui.css` at the root of your add-on package to serve as the entry point for the CMSUI styles.
This file is also a CSS file containing the styles that you want your app to load for the CMSUI.

## Content styles

Blocks render in both the Public UI and the CMSUI editor, and they must look the same in both.
To style block content, create a file {file}`styles/content.css` at the root of your add-on package.
The app loads it in both the Public UI and the CMSUI, so you write block styles once.

The content styles of all add-ons are loaded first, inside the `plone-content` cascade layer.
This layer sits above the reset in `base` and below `plone-layout`, `utilities` and site customizations in `custom`.
The `plone-layout` layer holds the framework's own page frame: the header, the content area, the footer, and the slots and views of `@plone/layout` and `@plone/publicui`.
Its selectors have zero specificity, and the CSS Modules of `@plone/layout` sit in the nested `plone-layout.modules` layer, so the frame styles win over them whatever order the sheets load in.
The rules of a theme's {file}`publicui.css` in `custom` beat the page frame by layer, whatever their specificity or load order.
The full layer order is set by `@plone/theming` in `config.settings.cssLayers`.

A theme that ships its own reset should load it into the `base` layer, for example with `@import 'modern-normalize.css' layer(base);`.
Tailwind already places its preflight there.
A reset loaded without a layer, or in a layer that isn't declared in `config.settings.cssLayers`, wins over the content styles.

### Authoring rules

Follow these rules in {file}`styles/content.css`, so the same file works under any reset and in both user interfaces.

- Set every property your rules rely on, such as margins, padding, list style, or image display.
  Don't assume a particular reset: in the Public UI, the reset depends on the theme, which may use Tailwind's preflight, another reset, or none.
- Don't declare a `@layer` in the file.
  The loader assigns the `plone-content` layer to the whole file.
- Write framework block styles inside `:where()`, so they have zero specificity and any override wins.
- Don't use CSS Modules or Tailwind utilities.
  Use the block anatomy classnames instead, such as `.block`, `.block-<type>`, `.category-<category>`, and `.slate-<type>`.
- Read values from custom properties with a fallback, such as `var(--block-caption-color, var(--muted-foreground))`, and don't declare those properties in framework styles.
  Themes then change a value by setting the property.
- Don't target `:root`, `html`, `body`, or bare element selectors such as `h1` or `figure img`.
  Declare content tokens on the `.content-area` element, which wraps the block content in both user interfaces.
  A theme that shares its tokens with the header and footer can declare them on `.app-slot` too, the element that wraps the header, the content, and the footer in the Public UI.
  `.app-slot` doesn't exist in the CMSUI, so these tokens never reach the editor's own interface.

### Override block styles from an add-on

A theme or any other add-on overrides block styles in its own {file}`styles/content.css`.
The override ends up in the same `plone-content` layer as the framework styles, so it applies in both the Public UI and the editor.

The framework styles use zero specificity:

```css
/* @plone/plate/styles/content.css */
:where(.slate-callout > .block-inner-container) {
  background-color: var(--block-callout-background, var(--muted));
}
```

A theme can either change a token, which is the preferred way, or override the rule:

```css
/* my-theme/styles/content.css */
.content-area {
  --block-callout-background: var(--accent-color);
}

.block-callout .block-inner-container {
  border-left: 4px solid var(--primary);
}
```

The theme's rule wins because its specificity is higher.
With equal specificity, the add-on loaded later wins.
{doc}`/how-to-guides/style-blocks-in-a-theme` lists every block's parts and tokens.

```{warning}
Don't wrap the rules of {file}`styles/content.css` in a `@layer`, not even `@layer custom`.
Because the loader imports the whole file into `plone-content`, the wrapped rules end up in a sub-layer, such as `plone-content.custom`.
Within a layer, rules placed directly in it win over its sub-layers, so your overrides would silently lose against the framework styles.
```

Styles in {file}`styles/publicui.css`, even inside `@layer custom`, only apply to the Public UI.
Use them for page-level styling, such as the header, the footer, or the layout, inside `@layer custom` so they win over the `plone-layout` frame, and use {file}`styles/content.css` for anything that targets blocks.

## Tailwind sources

An add-on that lists `tailwindcss` in `dependencies` or `peerDependencies` gets Tailwind `@source` lines in the generated loaders, so Tailwind scans the add-on for utility classes.
The sources are scoped to code files, `**/*.{js,jsx,mjs,cjs,ts,tsx,html}` inside the add-on, so documentation, news fragments and {file}`package.json` never contribute utilities.
Test and story files (`*.test.*`, `*.spec.*`, `*.stories.*`) and `acceptance` folders are excluded with `@source not` lines.
Keep the classes of your add-on in code files.
The loader emits these lines only when the stylesheet chain of that user interface imports Tailwind.
It follows the `@import`s of every add-on stylesheet of the Public UI or the CMSUI, recursively, looking for `tailwindcss`.
Without Tailwind in the chain, such as a Public UI build without a Tailwind theme, `@source` means nothing to the bundler, so it would end up in the production CSS with the paths of the build machine.
A skin opts into Tailwind by importing `@plone/theming/styles/tailwind.css` from its {file}`styles/publicui.css`.
Add-on authors don't need to change anything.

## Generated loaders

`@plone/registry` has a helper utility `createAddonsStyleLoader` which generates the add-ons loader files.
Each file contains the aggregated files from all the registered add-ons, keeping the order in which they were defined.

These loaders are also `.css` files and are placed in the {file}`.plone` directory in the root of your application.
They're called {file}`publicui.css` for the Public UI, {file}`cmsui.css` for the CMSUI, and {file}`content.css` for the content styles.
Both {file}`publicui.css` and {file}`cmsui.css` import {file}`content.css` first, inside the `plone-content` layer.

```{important}
This file is generated and maintained by `@plone/registry`.
You should neither modify it nor add your own styles in here.
It will be overwritten in the next bundler run.
```
