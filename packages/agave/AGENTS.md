# AGENTS.md

This file applies only to `packages/agave` and its subdirectories.

## What This Package Is

- `@plone/agave` is the **example base theme for Plone Aurora**.
- It is a CSS-only theme that consumes design tokens and primitives from `@plone/theming`.
- It is intended as a starting point that end users will most likely **remove and replace** with their own custom theme.
- TypeScript or React code may be added in the future if needed, but this is not planned — keep it CSS-first.

## Package Model

- CSS lives under `styles/`.
  - `tokens.css` holds the token values, the skins and the colour modes; `content.css` holds the headings and the block styles. The app loads both in the Public UI and the CMSUI editor (`tokens.css` in the `theme` layer, after the contract of `@plone/theming`; `content.css` in the `plone-content` layer), so the content looks the same in both. Token values are set on `:where(.app-slot, .content-area)` (zero specificity; `.app-slot` is the Public UI page root). A token set on a block's own element (the teaser and callout re-scopes, block themes) or one that must beat a framework rule on the same element (the full width blocks' gutter) stays in `content.css`, with the block rules: in `theme` it would lose to the framework's `plone-content` rules. The definitions and defaults of the contract tokens, and the derived `--border`, `--input`, `--muted` and `--muted-foreground`, are `@plone/theming`'s; Agave only sets values.
  - The Default skin applies everywhere. The Nieve skin is live CSS in `tokens.css`, an example of another skin: it overrides Default when `data-skin="nieve"` is set on `<html>`.
  - The page is light, whatever the OS prefers. The colour tokens carry their dark values with `light-dark()`, and `data-mode="dark"` (or the `dark` class) on `<html>` switches the Public UI to them. Nothing sets it yet; keep it that way unless a mode switch is planned. The editor's content stays light in any mode.
  - The header scrolls with the page. `data-sticky="on"` on `<html>` makes it sticky and raises `--sticky-offset` to clear it (`publicui.css`, section G). Nothing sets it yet.
  - `publicui.css` imports `@plone/theming` first, then styles the frame: the header, the footer and the core views (event, search, sitemap), in the `custom` layer. It only reads tokens.
- Every selector in `styles/` is wrapped in `:where()`: zero specificity (a trailing pseudo-element such as `::marker` stays outside), gated by stylelint's `selector-max-specificity`. Precedence comes from the layers and, within a file, from source order: base rules before their state rules.
- Surfaces: the header and the footer carry `data-surface`, and `@plone/theming` recomputes their derived tokens. Agave never recomputes them. The header and footer take their roles from per-surface role tokens declared on `:where(.app-slot, .content-area)` and defaulting to the page's roles: `--header-primary`, `--footer-accent`… A theme or skin changes their focus ring or fills through them, not through the surface's `--brand`. Block themes (`data-surface="block"`, set by `@plone/plate`'s style fields or a block's markup) are `@plone/layout`'s: it sets the element's colours from the theme, paints it and re-points the roles on its children. Agave only re-declares on the element the aliases it declares on the slot that point at a contract colour (card, quote and callout fills, separator colour, Nieve's rules), so they follow the theme, never a skin's palette literals. Its own re-scopes (the callout's box, the teaser's content, the headings' `color: inherit`) skip an element with `data-surface`. Teasers and callouts aren't surfaces.
- The search page's hook classes are `search-field`, `search-submit` and `search-result-title`, global names from `@plone/publicui` that `publicui.css` styles (section on the core views). Style the field's wrapper, not the input inside it.
- Sizes come from the scales in `tokens.css`, never literal values: spacing from `--space-3xs` to `--space-4xl` (multiples of `--space`, 1rem), text from `--font-size-xs` to `--font-size-display` (from `--font-size` and `--type-scale`), plus the line height, radius, tracking, control and icon size tokens. Names that Tailwind's utilities read (`--radius-lg`, `--tracking-tight`, `--font-sans`…) are never declared here, since they would change every `rounded-lg` or `tracking-tight` under the slot: the card radius is `--card-radius` and the titles' tracking is `--title-tracking`. `--radius`, `--ring-width`, `--ring-offset`, `--font-body` and `--font-heading` are contract tokens that Agave only sets. Round a new value to the nearest step instead of adding one. The exceptions: the skins' own values (base sizes, colours, shadows, background patterns), query breakpoints (CSS doesn't allow `var()` in them), component dimensions written as whole multiples of `--space` (such as the event panel's `calc(var(--space) * 22)`), and the header height and sticky offset, which live on `:root` in rem because the tokens don't reach it.
- The focus ring is `@plone/layout`'s, in the `plone-layout` layer, drawn with the contract's `--ring`, `--ring-width` and `--ring-offset`. Agave sets the tokens and keeps only the focus styles of its own components, such as the search field's wrapper.
- Responsive rules are container queries on the regions `@plone/layout` declares: `@container header`, `footer` and `content` (`#header`, `#footer`, `.content-area`), so each region follows its own width. Settings carried by a token are style queries, such as `@container style(--nav-align: center)`. Media queries are only for device and user preferences (`hover`, `prefers-reduced-motion`).
- The brand color is `--brand`; `--accent` keeps `@plone/theming`'s meaning, a subtle hover fill.
- Import from `@plone/theming` for foundational tokens (colors, typography, spacing). Do not redefine what `@plone/theming` already provides.
- Keep styles scoped and avoid leaking global resets or overrides that other packages would not expect.
- Do not add app-specific logic (routing, data fetching, state management) here.

## Editing Rules

- Keep changes minimal and theme-local.
- When restyling an element, check if `@plone/theming` already provides a token or utility for it before adding new CSS variables.
- If TypeScript or React code ever becomes necessary, discuss it explicitly before adding it — the CSS-only constraint is intentional.

## Validation

```sh
pnpm exec stylelint "packages/agave/styles/*.css"
pnpm --filter @plone/agave test --run
```

The test checks that the stylelint gate rejects selectors with specificity.
