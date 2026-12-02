# @plone/theming-demo

Demo tools for Plone Aurora themes.
It holds the skin tuner, a floating panel that shows off Agave's skins: it switches the skin and the colour mode, and lets you try other colours, fonts, font size, line height, corner radius and spacing on the live page.

## For demo sites only

Add it only to a demo site, such as the Plone demo site.
Do not add it to a production site:

- it shows the panel to every visitor;
- a font with a Google Fonts entry loads from Google when chosen, which sends the visitor's IP address to Google;
- it stores the visitor's choices in `localStorage` and writes them into an unlayered `<style>` tag.

## Add it to a demo site

The skin tuner tunes Agave's skins, so the site needs `@plone/agave`, which the official add-ons of `@plone/aurora` include.
Add this add-on after them in the project's `registry.config.ts`:

```ts
import { addons as auroraAddons, theme } from '@plone/aurora/registry.config';

const addons = [...auroraAddons, '@plone/theming-demo'];

export { addons, theme };
```

In the Aurora repository, the development app loads it when `PLONE_THEMING_DEMO` is set:

```sh
PLONE_THEMING_DEMO=1 pnpm --filter @plone/aurora-dev start
```

## Why it lives in the Aurora repository

The skin tuner reads Agave's tokens and skins, which change from one Aurora release to the next.
In a repository of its own, it would need a new release after every Aurora release to follow them.
Here, a change to Agave's skins updates the skin tuner in the same commit, and the add-on is released with every Aurora release.
