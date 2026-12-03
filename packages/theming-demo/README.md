# @plone/theming-demo

Demo tools for Plone Aurora themes.
It holds the skin tuner, a floating panel that shows off Agave's skins: it switches the skin and the colour mode, and lets you try other colours, fonts, font size, line height, corner radius and spacing on the live page.

## For demo sites only

Add it only to a demo site, such as the Plone demo site.
Do not add it to a production site:

- it shows the panel to every visitor;
- it adds about 540 kB of font files to the package, which load only when a visitor chooses a font;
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

## Fonts

The fonts that the panel offers are bundled in the add-on, in `fonts/`, and declared in `styles/publicui.css`, which the Public UI loads like any add-on's styles.
No font loads from Google Fonts or any other third-party server.
They are variable `woff2` files with the Latin subset, from the `@fontsource-variable` packages.
Each family's SIL Open Font License is next to the files, in `fonts/OFL-<family>.txt`.

## Why it lives in the Aurora repository

The skin tuner reads Agave's tokens and skins, which change from one Aurora release to the next.
In a repository of its own, it would need a new release after every Aurora release to follow them.
Here, a change to Agave's skins updates the skin tuner in the same commit, and the add-on is released with every Aurora release.
