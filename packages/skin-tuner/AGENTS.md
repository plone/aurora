# AGENTS.md

This file applies only to `packages/skin-tuner` and its subdirectories.

## What This Package Is

- `@plone/skin-tuner` is the skin tuner (`SkinTuner.tsx`), a floating panel that switches the skins of the site's theme and the colour mode, and tries other colours, fonts and sizes on the live page. The theme is Agave, or a theme on top of Agave.
- It is for demo sites only, such as the Plone demo site. Never add it to `@plone/aurora`'s official add-ons, `@plone/agave`, or the acceptance builds.
- It lives in this repository, and is released with Aurora, so it follows Agave's tokens without a release of its own after each Aurora release.

## Package Model

- `index.ts` registers the skin tuner in the `belowContent` slot.
- `SkinTuner.tsx` lists the skins of `config.settings.skins`, which the theme sets (Agave sets its own; a theme on top of Agave replaces them), and falls back to Agave's when it is empty.
- It reads each skin's values from the page (`readValues`): it resolves the tokens on a hidden element inside `.app-slot`, with its own `<style>` switched off, in both colour schemes. So it shows the theme's values, whatever the theme, and mirrors none.
- It writes only the changed tokens into an unlayered `<style>` tag. A changed colour holds both modes: the mode you didn't change keeps the theme's value.
- It follows `data-skin` and `data-mode` on `<html>` (a `MutationObserver`), so it stays in step with a theme's own skin picker.
- The atmosphere is the one value it mirrors: Agave's default skin builds its page background from a colour that no token holds (`atmosphereCss`, `ATMOSPHERE_DEFAULT`). The panel offers it only where the skin's `--background-image` uses that colour.
- It imports nothing from Agave.
- The panel starts closed.
- The fonts of its list (`FONTS`) are bundled: variable Latin `woff2` files in `fonts/`, each family with its `OFL-<family>.txt` license, declared in `styles/publicui.css`. Never load a font from Google Fonts or any other third-party CDN. When you add a family, add its files, its license with the family's own copyright line, and its `@font-face`.

## Editing Rules

- When Agave's skins change, update `config.settings.skins` in `@plone/agave`'s `index.ts` in the same commit.
- When Agave's default skin changes its atmosphere (`--background-image`, `--callout-background`, `--quote-image`), update `atmosphereCss` and `ATMOSPHERE_DEFAULT` in the same commit.
- When a token the panel tunes is renamed, update `readValues` and `TOKEN_CSS`.
- Keep it self-contained: no Tailwind classes and no styles other than the `@font-face` rules in `styles/publicui.css`, so it works on top of any Agave build and any theme on top of Agave.

## Validation

```sh
pnpm --filter @plone/skin-tuner exec tsc --noEmit
PLONE_SKIN_TUNER=1 pnpm --filter @plone/aurora-dev build
```
