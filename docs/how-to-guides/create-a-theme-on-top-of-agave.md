---
myst:
  html_meta:
    "description": "Create your own Plone Aurora theme on top of Agave, with skins, Tailwind CSS utilities, and shadcn components."
    "property=og:description": "Create your own Plone Aurora theme on top of Agave, with skins, Tailwind CSS utilities, and shadcn components."
    "property=og:title": "Create a theme on top of Agave"
    "keywords": "Plone Aurora, theme, Agave, skins, tokens, Tailwind CSS, shadcn"
---

# Create a theme on top of Agave

This guide shows you how to create a theme that builds on Agave, the default theme of Plone Aurora.
Your theme sets new values for Agave's tokens, adds skins, styles its own blocks, and decorates the page frame.
It keeps Agave's rules for everything it doesn't change.

The [`@plone/xmas-theme`](https://github.com/plone/xmas-theme) repository has a complete example of such a theme, with three skins.
Its layout is the one of the {term}`Cookieplone` add-on template.

(theme-on-agave-package-label)=

## Create the package

Create an add-on with the {term}`cookieplone` generator, as {doc}`../get-started/create-package` shows.
Add Agave, the theming package, and Tailwind CSS to its dependencies.

```shell
pnpm --filter <theme-name> add @plone/agave @plone/theming tailwindcss
```

Your theme's styles live in three files:

- {file}`styles/tokens.css` holds the token values and the skins.
  The app loads it in both the Public UI and the editor, after the token contract and Agave's values.
- {file}`styles/content.css` holds the block styles.
  The app loads it in both the Public UI and the editor.
- {file}`styles/publicui.css` holds the Tailwind extensions and the page frame's decoration.
  The app loads it in the Public UI only.

(theme-on-agave-register-label)=

## Register the theme after Agave

The official add-ons of `@plone/aurora` include `@plone/agave`, last in the list.
Add your theme after them in your project's {file}`registry.config.ts`.

```ts
// registry.config.ts
import { addons as auroraAddons } from '@plone/aurora/registry.config';

const addons = [...auroraAddons, '<theme-name>'];

export { addons };
```

{doc}`register-an-add-on` shows the other ways to register an add-on.

The styles loader keeps this order.
Agave's rules and your theme's rules have zero specificity.
The rule that comes later wins.
Your theme's rules come after Agave's.

(theme-on-agave-values-label)=

## Set the token values

Set your values in {file}`styles/tokens.css`, on `:where(.app-slot, .content-area)`.
`.app-slot` wraps the Public UI.
`.content-area` wraps the content in the Public UI and the editor.

```css
/* packages/<theme-name>/styles/tokens.css */
:where(.app-slot, .content-area) {
  /* the token contract of @plone/theming */
  --background: #fbf6ec;
  --foreground: #2a1a14;
  --brand: #9e1b32;
  --brand-foreground: #fff7e8;
  --primary: var(--brand);
  --primary-foreground: var(--brand-foreground);
  --radius: 8px;
  --font-heading: Georgia, 'Times New Roman', serif;
  --block-spacing: calc(var(--font-size) * 2);
  /* Agave's tokens */
  --header-background: #9e1b32;
  --header-foreground: #fff7e8;
  --footer-background: #1f4d3a;
  --footer-foreground: #f3eadb;
}
```

`--radius` also sets the corners of the shadcn components, through the `rounded-*` utilities.

Set only values.
Do not declare the derived tokens, `--border`, `--input`, `--muted`, and `--muted-foreground`.
The contract recomputes them on every surface from its own colors.
Change the mix knobs instead, `--border-mix`, `--muted-mix`, and `--muted-foreground-mix`.

{doc}`../reference/theme-tokens-in-tailwind` lists the Tailwind utilities that read these tokens.

(theme-on-agave-bands-label)=

## Give dark bands their own roles

The header and the footer are surfaces with their own colors.
Agave gives each one its own role tokens, such as `--header-primary`, `--header-accent`, and `--header-ring`.
By default they take the page's roles.

When your header or footer is a dark band, the page's roles don't stand out on it.
Set the band's role tokens on `:where(.app-slot, .content-area)`, from the band's own colors.

```css
/* packages/<theme-name>/styles/tokens.css */
:where(.app-slot, .content-area) {
  --header-primary: var(--header-foreground);
  --header-primary-foreground: var(--header-background);
  --header-accent: color-mix(
    in oklab,
    var(--header-foreground) 15%,
    var(--header-background)
  );
  --header-accent-foreground: var(--header-foreground);
  --header-ring: #f3d88e;
  --footer-ring: #f3d88e;
}
```

The `--footer-*` tokens work the same way.

(theme-on-agave-skins-label)=

## Add skins

A skin is another set of values for the same tokens.
Agave selects a skin from the `data-skin` attribute on the `html` element.
Write each skin after your default values, with the same zero specificity.

```css
/* packages/<theme-name>/styles/tokens.css */
:where([data-skin='snow'] :is(.app-slot, .content-area)) {
  --background: #f4f8fb;
  --foreground: #0f1f2e;
  --brand: #1d5f8a;
  --radius: 0px;
  --header-background: #f4f8fb;
  --header-foreground: #0f1f2e;
}
```

A skin overrides only the values it sets.
It inherits the others from your default values.
When a skin's header is light while your default header is dark, set its `--header-*` role tokens back to the page's roles, such as `--header-ring: var(--ring)`.

Declare your skins in your theme's `install` function, in `config.settings.skins`.
List each skin's name, the value of `data-skin`, and the title that people read.
Put your default skin first: it applies without a `data-skin` attribute.
Your list replaces Agave's skins, so add your theme after Agave.

```ts
// packages/<theme-name>/index.ts
import type { ConfigType } from '@plone/registry';

export default function install(config: ConfigType) {
  config.settings.skins = [
    { name: 'default', title: 'Default' },
    { name: 'snow', title: 'Snow' },
  ];
  return config;
}
```

Tools that switch skins read this list, such as the skin tuner, which {doc}`add-the-skin-tuner` describes.

(theme-on-agave-blocks-label)=

## Style blocks

Style Agave's blocks and your own in {file}`styles/content.css`, as {doc}`style-blocks-in-a-theme` shows.
Wrap every selector in `:where()`.
Prefer changing a token on the element over overriding a property.

```css
/* packages/<theme-name>/styles/content.css */
:where(.content-area .slate-blockquote > .block-inner-container) {
  --border: #d9b25a;
  --border-width: 2px;
}
```

A block of your own that has its own colors is a block theme.
Give its element a `data-surface="block"` attribute, and set the block theme properties on it in CSS.
The framework paints the element with the theme, and sets its `--background`, `--foreground`, `--card`, and muted text from it.
The lines, muted text, cards, links, and focus ring of the element and of what is inside it follow the theme.

```tsx
// packages/<theme-name>/blocks/Banner/BannerView.tsx
<div className="block-banner__band" data-surface="block">
  <p className="block-banner__text">{text}</p>
</div>
```

```css
/* packages/<theme-name>/styles/content.css */
:where(.block-banner__band) {
  --theme-color: var(--brand);
  --theme-foreground-color: var(--brand-foreground);
  padding: var(--space-s) var(--space-xl);
  border-radius: var(--radius);
}
```

The values resolve on the band, where `--background`, `--foreground`, `--card`, `--border`, and the other derived tokens are the theme's.
They may point at the roles, the brand, such as `var(--brand)` here, and any other token, never at those.
The band's own rules read the theme's tokens: `var(--border)` is the theme's line.
A block that needs the colors around it, such as a tint of the page's background, sets the values on a parent element.

{ref}`theming-block-themes-label` explains block themes.
The Christmas banner and the holiday alert of [`@plone/xmas-theme`](https://github.com/plone/xmas-theme) are examples.

(theme-on-agave-frame-label)=

## Decorate the page frame

Style the header, the footer, and the rest of the page frame in {file}`styles/publicui.css`, inside the `custom` cascade layer.
The `custom` layer sits above the frame's own layer.
Your rules win over the frame's.
Agave's frame rules are in the `custom` layer too.
Yours come after them.

```css
/* packages/<theme-name>/styles/publicui.css */
@layer custom {
  :where(#footer) {
    position: relative;
  }
  :where(#footer)::before {
    position: absolute;
    height: 8px;
    background: var(--brand);
    content: '';
    inset: 0 0 auto;
  }
}
```

Overlays in the Public UI render inside `.app-slot`.
Do not set `transform`, `filter`, `contain`, or `overflow: hidden` on `.app-slot`.

(theme-on-agave-tailwind-label)=

## Use Tailwind and shadcn components

Agave already loads Tailwind in the Public UI.
Your theme only extends it, in {file}`styles/publicui.css`.
Do not import Tailwind again.

- Use the role utilities, such as `bg-primary` and `text-muted-foreground`.
  Your components then follow each skin.
- Map your theme's own colors with `@theme inline`, and add utilities with `@utility`.
- Add shadcn components with the shadcn CLI.

{doc}`add-tailwind` shows each of these steps.

(theme-on-agave-check-label)=

## Check the theme

Build the app and check your theme in the Public UI and in the editor.

- Open a page and switch the skin by setting `data-skin` on the `html` element in the browser's developer tools.
- Open the same page in the editor.
  The blocks look the same as in the Public UI.
- Move the focus with the keyboard into the header and the footer.
  The focus ring stands out from each band.

The acceptance tests of [`@plone/xmas-theme`](https://github.com/plone/xmas-theme), in {file}`acceptance/tests/xmas-theme.test.ts`, check each of these points with Playwright.
The acceptance workflow of Plone Aurora runs them against every change, with the packages of that change.
