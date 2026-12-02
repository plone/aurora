---
myst:
  html_meta:
    "description": "Add the skin tuner of @plone/theming-demo to a Plone Aurora demo site, to show off Agave's skins."
    "property=og:description": "Add the skin tuner of @plone/theming-demo to a Plone Aurora demo site, to show off Agave's skins."
    "property=og:title": "Add the theming demo to a demo site"
    "keywords": "Plone Aurora, demo site, Agave, skins, skin tuner, theming"
---

# Add the theming demo to a demo site

This guide shows you how to add the skin tuner to a Plone Aurora demo site.
The skin tuner is a floating panel from the `@plone/theming-demo` add-on.
It switches Agave's skins and the colour mode.
It also tries other colors, fonts, font sizes, line heights, corner radii, and spacing on the live page.

```{warning}
Add `@plone/theming-demo` only to a demo site, such as the Plone demo site.
Every visitor sees the panel.
A font from Google Fonts loads from Google when a visitor chooses it, which sends the visitor's IP address to Google.
```

(theming-demo-install-label)=

## Install the add-on

Add `@plone/theming-demo` to your project.

```shell
pnpm add @plone/theming-demo
```

(theming-demo-register-label)=

## Register the add-on after Agave

The skin tuner tunes Agave's skins.
The official add-ons of `@plone/aurora` include `@plone/agave`.
Add `@plone/theming-demo` after them in your project's {file}`registry.config.ts`.

```ts
// registry.config.ts
import { addons as auroraAddons, theme } from '@plone/aurora/registry.config';

const addons = [...auroraAddons, '@plone/theming-demo'];

export { addons, theme };
```

The panel appears below the content of every page in the Public UI.
It starts closed.
Open it with its {guilabel}`+` button.

(theming-demo-repository-label)=

## Why it is part of the Aurora repository

The skin tuner reads Agave's tokens and skins.
They change from one Aurora release to the next.
`@plone/theming-demo` lives in the Aurora repository and is released with Aurora.
It follows Agave's changes without a release of its own after each Aurora release.
