# AGENTS.md

This file applies only to `packages/theming-demo` and its subdirectories.

## What This Package Is

- `@plone/theming-demo` holds demo tools for Plone Aurora themes. Today it holds the skin tuner (`SkinTuner.tsx`), a floating panel that switches Agave's skins and colour mode, and tries other colours, fonts and sizes on the live page.
- It is for demo sites only, such as the Plone demo site. Never add it to `@plone/aurora`'s official add-ons, `@plone/agave`, or the acceptance builds.
- It lives in this repository, and is released with Aurora, so it follows Agave's tokens and skins without a release of its own after each Aurora release.

## Package Model

- `index.ts` registers the skin tuner in the `belowContent` slot.
- `SkinTuner.tsx` mirrors the values of Agave's skins (`DEFAULTS`, `TOKEN_DEFAULTS`, `SELECTOR`) and writes the overrides into an unlayered `<style>` tag. It imports nothing from Agave.
- The panel starts closed.
- The fonts of its list (`FONTS`) are bundled: variable Latin `woff2` files in `fonts/`, each family with its `OFL-<family>.txt` license, declared in `styles/publicui.css`. Never load a font from Google Fonts or any other third-party CDN. When you add a family, add its files, its license with the family's own copyright line, and its `@font-face`.

## Editing Rules

- When Agave's skins or tokens change, update the mirrored values in `SkinTuner.tsx` in the same commit.
- Keep it self-contained: no Tailwind classes and no styles other than the `@font-face` rules in `styles/publicui.css`, so it works on top of any Agave build.

## Validation

```sh
pnpm --filter @plone/theming-demo exec tsc --noEmit
PLONE_THEMING_DEMO=1 pnpm --filter @plone/aurora-dev build
```
