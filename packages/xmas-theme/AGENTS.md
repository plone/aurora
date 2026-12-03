# AGENTS.md

This file applies only to `packages/xmas-theme`.

- `@plone/xmas-theme` is a theme on top of `@plone/agave`, with Tailwind and three skins (`noel`, the default, `neve` and `dourado`). Only the acceptance tests load it, after Agave, when `PLONE_XMAS_THEME` is set at build time (see `apps/aurora/registry.config.ts`). It is the real-world check of a theme built on Agave.
- `styles/tokens.css` sets token values only, with zero specificity (`:where()`), on `.app-slot, .content-area`: the token contract of `@plone/theming` and Agave's tokens. Each skin is a `:where([data-skin='<name>'] :is(.app-slot, .content-area))` rule after the default. `styles/content.css` styles the theme's own blocks, including their block theme properties. Plain CSS in both: no `@layer`, no Tailwind.
- Don't re-declare the derived tokens (`--border`, `--input`, `--muted`, `--muted-foreground`): set `--background` and `--foreground`, or the `--*-mix` knobs. A block with its own colours is a block theme: its element carries `data-surface="block"` and sets `--theme-color` and `--theme-foreground-color`. `@plone/layout` sets `--background`, `--foreground`, `--card`, `--muted-foreground` and the derived tokens from them on the element, and paints it, so the element's own rules read the theme's tokens. The values may point at the roles, the brand and any other token, but never at those: on the element that is a cycle. A theme that needs the surrounding colours (the alert's tint of the page background) sets the values on a parent element.
- The roles (`--primary`…) are set once. The header is a coloured band, so the theme sets its own `--primary` there (`--header-primary`).
- `styles/publicui.css` extends Agave's Tailwind (`@theme inline`, `@utility`) and decorates the frame in `@layer custom`, reading tokens. It doesn't import Tailwind: Agave does.
- Blocks don't set outer margins: the gap after a block is `--block-spacing-after` (`@plone/layout`).
- `components/ui/` comes from the shadcn CLI (`components.json`). After generating a component, run ESLint with `--fix` and Prettier, and import `Slot` from `@radix-ui/react-slot`, the version `@plone/plate` uses, instead of `radix-ui`.
- The specs in `acceptance/` assert the theme's exact values. Change both together.
