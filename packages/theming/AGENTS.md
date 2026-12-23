# AGENTS.md

This file applies only to `packages/theming` and its subdirectories.

## What This Package Is

- `@plone/theming` provides the **CSS foundations for Plone Aurora theming**.
- It defines the core design tokens and primitives that other packages and themes build on:
  - The token contract (`styles/tokens.css`): plain CSS, no Tailwind, with neutral literal defaults for the tokens the framework packages read. A token is there only if a framework package reads it without a fallback or a theme must set it. It has zero specificity (`:where(:root)`) and declares no `@layer`: it's this package's `styles/tokens.css` entry, which the styles loader imports into the `theme` layer, first among the add-ons' token files, before the themes' values. Defaults are plain values, never `var()` of another token. The one exception is a second rule for the derived tokens (`--border`, `--input`, `--muted`, `--muted-foreground`): a `color-mix()` of a surface's own `--background` and `--foreground`, by the `--border-mix`, `--muted-mix` and `--muted-foreground-mix` knobs, recomputed on `:root`, `.app-slot`, `.content-area` and `[data-surface]` (a region with its own colours: the header, the footer and block themes, `data-surface` `header`, `footer` or `block`). Role tokens (`--primary`, `--secondary`, `--accent`, `--ring`) are the theme's and are never recomputed per surface: a theme whose roles alias other tokens (`--primary: var(--foreground)`) must re-resolve them per surface, since a `var()` resolves where it is declared. Agave's pattern is per-surface role tokens (`--header-primary`…) declared on the slot and assigned to the roles by each surface's rule. Themes set values on `.app-slot, .content-area`, but a derived token set there still loses to the formula on every `[data-surface]` element: tune the knobs, or replace the token on `:where(.app-slot, .content-area, [data-surface])`. Never make `.app-slot` a containing block or a clipping box (`transform`, `filter`, `backdrop-filter`, `perspective`, `contain`, `container-type`, `will-change` of those, `overflow` other than `visible`): Public UI overlays render inside it, and `position: fixed` ones would be mispositioned or clipped. Names avoid Tailwind's default theme names.
  - Entry files the styles loader picks up: `styles/tokens.css` (the contract, in both user interfaces) and `styles/publicui.css`, a minimal base (page colours, system font) in `base` with zero specificity, which Tailwind's preflight overrides when present. No reset by default; `styles/reset.css` is an opt-in reset in `base` for themes without Tailwind
  - Tailwind integration layer (`styles/tailwind.css`): the Tailwind setup, its preflight reset, and the mapping of the contract to Tailwind (`@theme inline`, so `bg-primary` resolves `--primary` where it's used and follows a theme's values on `.app-slot` and every surface). It imports `tokens.css` into `theme` for the Storybooks, and declares no token values of its own: only the dark values, with zero specificity, until the colour mode work. Don't add plain `:root` token blocks here or in `@plone/cmsui`'s `cmsui.css`: in the same `theme` layer they beat the contract's `:where(:root)`
  - The cascade layer order (`index.ts`, `config.settings.cssLayers`): `theme`, `base`, `components`, `plone-components`, `plone-content`, `plone-layout`, `utilities`, `custom`. Resets go in `base`, block content in `plone-content`, the framework's page frame in `plone-layout` (with its CSS Modules in the nested `plone-layout.modules`), a theme's frame decoration in `custom`. Adding or reordering a layer is a breaking change: update the upgrade guide
  - Shared utility classes (`styles/utilities.css`): the `icon-*` sizes the `@plone/icons` `Icon` component uses
  - Tailwind-only colour variables (`styles/colors.css`), also imported by `packages/controlpanels/src/styles/controlpanels.css`
  - `styles/reset.css` and `styles/simple/reset.css` are plain resets for themes without Tailwind
  - Legacy plain CSS, not part of the contract: `styles/theme.css`, `styles/simple/base.css` and `styles/simple/components.css`. Only the Storybooks of `@plone/tooling` and `@plone/layout` (`.storybook/preview`) use them. Don't build on them
- The rule: the contract files (`tokens.css`, `publicui.css`, `reset.css`, `simple/reset.css`) import nothing Tailwind. A skin opts in by importing `@plone/theming/styles/tailwind.css`. A guard test checks it (`plain-contract.test.ts`); `tokens.test.ts` checks the contract itself.
- It is consumed by `@plone/agave` (the example theme) and can be consumed by any custom theme. A theme imports `styles/tailwind.css` first, then sets the token values.
- It doesn't style elements beyond the minimal base: there's no typography here. Without a theme, the site looks like plain HTML in a system font, with the correct layout and the contract's colours.
- The generic color tokens follow shadcn: `--accent` is a subtle hover fill. A theme's brand color goes in `--brand`, which Tailwind exposes as the `brand` color (`text-brand`, `bg-brand`).
- The Quanta palette and the `@source` entries for `@plone/quanta` and `@plone/icons` stay here because the Public UI still renders Quanta components: the toolbar, and `Link`, `Container` and `Input` in a few visitor-facing views. Their utility classes (`text-quanta-sapphire`…) come from this palette.

> [!WARNING]
> This package is experimental. Breaking changes may occur without notice.

## Package Model

- All theming primitives are exposed as **CSS custom properties** (CSS variables) so they can be overridden at any scope.
- Changes here affect every package and theme that imports from `@plone/theming`.
- The `styles/simple/` folder provides a baseline reset for plain/unstyled contexts; its `base.css` and `components.css` are legacy (see above).

## Editing Rules

- Changes to token names or values here are **breaking changes** — update all consuming packages accordingly.
- Do not add JavaScript or TypeScript code to this package unless absolutely necessary; keep it CSS-first.
- When adding a new token, add it to the appropriate CSS file and ensure it is available in the Tailwind layer if applicable.

## Validation

A token contract test checks `styles/tokens.css`, and a guard test checks that the plain contract files contain no Tailwind syntax:

```sh
pnpm --filter @plone/theming test --run
```

For repo-wide CSS linting:

```sh
pnpm stylelint
```
