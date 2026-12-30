# AGENTS.md

This file applies only to `packages/publicui` and its subdirectories.

## What This Package Is

- `@plone/publicui` provides the **public-facing routes and page rendering for Plone Aurora**.
- It is the surface that anonymous visitors and authenticated users see when browsing the site.
- It covers content views, search results, and the sitemap.
- It consumes `@plone/layout` for structural page elements and `@plone/blocks` for block rendering.

> [!WARNING]
> This package is experimental. Breaking changes may occur without notice.

## Package Model

- **Routes** (`routes/`) define the public URL surface:
  - `content.tsx` — renders a content item by resolving its blocks through `@plone/layout`'s `RenderBlocks`
  - `search.tsx` — search results page
  - `sitemap.tsx` — sitemap view
  - `index.tsx` — route index / layout wrapper
  - `layers.css.tsx` — CSS layer declarations, and the rules that join neighbours with the same block theme, injected via React
- **Components** (`components/`) — components specific to a public page, such as `SearchResults/` for the search route.
- **Styles** (`styles/publicui.css`) — public-facing page styles.
- **Specificity**: every selector in `styles/publicui.css` and the `SearchResults` CSS Module is wrapped in `:where()` (a trailing pseudo-element stays outside), gated by stylelint's `selector-max-specificity` (`stylelint-gate.test.ts`). `publicui.css` sits in `plone-layout`, the CSS Module in the nested `plone-layout.modules`, like `@plone/layout`'s; no rule is unlayered. They read contract tokens only, so the pages work without Agave. Parts a theme restyles carry a global class name next to the module's (`search-field`, `search-submit`, `search-result-title`).
- **Page titles**: routes render their title with `@plone/layout`'s `DocumentTitle`, styled like the title block.
- **Quanta**: the search and sitemap routes use `Container` and `Input` from `@plone/quanta`. They need the Quanta palette and `@source` entries in `@plone/theming`; keep them until those components are replaced.

## Editing Rules

- Route components should stay **thin**: resolve data from the REST API (via `@plone/client`) and delegate rendering to `@plone/layout`, `@plone/blocks`, or the page-specific components in `components/`.
- Do not add editor or admin UI here — that belongs in `@plone/cmsui`.
- When adding a new public route, register it in `routes/index.tsx`.
- Keep CSS in `styles/` — do not inline significant styles into route components.

## Validation

```sh
pnpm --filter @plone/publicui test --run
pnpm --filter @plone/publicui check:ts
```

The `acceptance/no-agave/` tests prove the token contract of `@plone/theming` with the app built without Agave (`PLONE_NO_AGAVE=1`); a `with a plain CSS theme` block injects the CSS in `fixtures/` (`plain-theme.publicui.css` in `custom`, `plain-theme.tokens.css` in `theme`, plus the theming reset in `base`) after each navigation. To run them locally, start the acceptance backend with `make ci-acceptance-backend-start`, then:

```sh
PLONE_NO_AGAVE=1 make acceptance-frontend-prod-start
PLONE_NO_AGAVE=1 pnpm exec playwright test --project=no-agave
```

Visual regression tests for the site frame and the toolbar live under `acceptance/visual/` and run with `pnpm visual-test`. Baselines are only generated in CI, through the "Update VRT Screenshots" workflow; never commit locally generated screenshots.
