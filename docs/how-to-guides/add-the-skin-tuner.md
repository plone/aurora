---
myst:
  html_meta:
    "description": "Add the skin tuner of @plone/skin-tuner to a Plone Aurora demo site, to show off the skins of the site's theme."
    "property=og:description": "Add the skin tuner of @plone/skin-tuner to a Plone Aurora demo site, to show off the skins of the site's theme."
    "property=og:title": "Add the skin tuner to a demo site"
    "keywords": "Plone Aurora, demo site, Agave, skins, skin tuner, theming"
---

# Add the skin tuner to a demo site

This guide shows you how to add the skin tuner to a Plone Aurora demo site.
The skin tuner is a floating panel from the `@plone/skin-tuner` add-on.
It switches the skins of the site's theme and the color mode.
It also tries other colors, fonts, font sizes, line heights, corner radii, and spacing on the live page.

```{warning}
Add `@plone/skin-tuner` only to a demo site, such as the Plone demo site.
Every visitor sees the panel.
The add-on bundles about 540 kB of font files, which a visitor's browser loads only when the visitor chooses a font.
```

(skin-tuner-install-label)=

## Install the add-on

Add `@plone/skin-tuner` to your project.

```shell
pnpm add @plone/skin-tuner
```

(skin-tuner-register-label)=

## Register the add-on after Agave

The skin tuner tunes Agave's tokens.
The official add-ons of `@plone/aurora` include `@plone/agave`.
Add `@plone/skin-tuner` after them, and after your theme, in your project's {file}`registry.config.ts`.

```ts
// registry.config.ts
import { addons as auroraAddons, theme } from '@plone/aurora/registry.config';

const addons = [...auroraAddons, '@plone/skin-tuner'];

export { addons, theme };
```

The panel appears below the content of every page in the Public UI.
It starts closed.
Open it with its {guilabel}`+` button.

(skin-tuner-skins-label)=

## The skins it lists

The panel lists the skins of `config.settings.skins`.
Agave declares its own skins there.
A theme on top of Agave replaces them with its skins, as {ref}`theme-on-agave-skins-label` shows.

The panel starts each skin from the values on the page.
It reads them from the theme's CSS, so it shows the theme's own colors, fonts, and sizes.
When you change a color in one mode, the other mode keeps the theme's value.
When something else switches the skin or the color mode, such as a theme's own skin picker, the panel follows.

(skin-tuner-repository-label)=

## Why it is part of the Aurora repository

The skin tuner tunes Agave's tokens.
They change from one Aurora release to the next.
`@plone/skin-tuner` lives in the Aurora repository and is released with Aurora.
It follows Agave's changes without a release of its own after each Aurora release.
