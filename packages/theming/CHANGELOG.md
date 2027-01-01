# @plone/theming Release Notes

<!-- Do *NOT* add new change log entries to this file.
     Instead create a file in the news directory.
     For helpful instructions, see:
     https://6.docs.plone.org/contributing/index.html#change-log-entry
-->

<!-- towncrier release notes start -->

## 1.0.0-alpha.15 (2027-01-01)

### Documentation

- Listed the `--block-theme-spacing` hook in the token contract. @sneridagh [#668](https://github.com/plone/aurora/issues/668)

## 1.0.0-alpha.14 (2026-12-06)

### Internal

- Listed the accordion block tokens, `--block-accordion-*`, among the block hooks of the theming contract. @sneridagh 
- Listed the grid block tokens, `--block-grid-*`, among the block hooks of the theming contract. @sneridagh 

## 1.0.0-alpha.13 (2026-12-03)

### Bugfix

- Declare the dependencies on the other `@plone/*` packages as caret ranges (`workspace:^`), not exact versions: a project that installs a newer release of one of them no longer gets two copies of it, such as two configuration registries of `@plone/registry`. @sneridagh 

## 1.0.0-alpha.12 (2026-12-03)

### Breaking

- The generic tokens are in the `theme` cascade layer, so a theme overrides them from any layer. Removed the `h2` and `.documentFirstHeading` typography and the unused chart colors. Added the `--brand` token, the site's brand color, which `--color-brand` now follows; `--accent` stays a subtle hover fill. @danalvrz 

### Feature

- Added `styles/publicui.css`, which the styles loader picks up in the Public UI. With the token contract, which the loader picks up from `styles/tokens.css` in both user interfaces, Aurora renders without a theme too. The entry adds a minimal base (the contract's page colours on `body` and `.app-slot`, where themes set them, and a system font) that Tailwind's preflight overrides when present. Added `styles/reset.css`, an opt-in reset in the `base` layer for themes without Tailwind. @deodorhunter 
- Added `styles/tokens.css`, the token contract: the tokens the framework packages read, with neutral defaults, in plain CSS with no Tailwind, so any theme can set them. The styles loader loads it first among the add-ons' `styles/tokens.css`, in the `theme` layer, so it declares no `@layer` of its own. @deodorhunter 
- Added the `plone-layout` cascade layer to `config.settings.cssLayers`, between `plone-content` and `utilities`. It holds the framework's own page frame, so a theme's rules in `custom` win over it by layer, whatever their specificity or load order. @deodorhunter 
- The token contract has new tokens, `--radius`, `--ring-width`, `--ring-offset`, `--font-body` and `--font-heading`: the Tailwind entry derives `rounded-sm` to `rounded-xl` from `--radius` and `font-sans` from `--font-body`, the Public UI base sets the headings' font from `--font-heading`, and `@plone/layout`'s focus ring reads `--ring-width` and `--ring-offset`. @deodorhunter 
- `--border`, `--input`, `--muted` and `--muted-foreground` are now derived in `tokens.css`, recomputed from each surface's own `--background` and `--foreground` by the new `--border-mix`, `--muted-mix` and `--muted-foreground-mix` knobs on `:root`, `.app-slot`, `.content-area` and every `[data-surface]` element (the header, the footer and block themes). Role tokens such as `--primary` are set once by the theme. @deodorhunter 
- `styles/tailwind.css` now only maps the token contract to Tailwind: it imports `tokens.css` and no longer declares its own token values on `:root`, nor the container and toolbar widths in `@theme`, which beat the contract's defaults in the same layer. The unused `--muted-background` token and its `muted-background` colour are removed, and the dark values have zero specificity. @Humanaice 

### Internal

- Added a test that the plain contract files (`tokens.css`, `publicui.css`, `reset.css`, `simple/reset.css`) contain no Tailwind syntax. @deodorhunter 
- Set `--quanta-icon-size` as a runtime CSS custom property, so that the sizes of `Icon` from `@plone/icons` scale with `--spacing`. @sneridagh 

### Documentation

- Add the "Theme tokens in Tailwind" reference: the utilities that read the token contract, where they read their value, the names Tailwind owns, and a table for themes coming from Volto Light Theme. @Humanaice 
- Add the "Theming in Plone Aurora" conceptual guide, the "Theme tokens" reference, and the "Create a theme that replaces Agave" how-to guide. @deodorhunter 
- Update the "Add Tailwind CSS to your add-on" guide: when to import the Tailwind entry of `@plone/theming`, the role utilities that follow the theme, `@theme inline` for an add-on's own colors, and adding shadcn components. @Humanaice 

## 1.0.0-alpha.11 (2026-12-01)

### Internal

- Removed the `@source` entries with paths into `node_modules`, which only worked in the workspace: the registry adds them now. @sneridagh 

## 1.0.0-alpha.10 (2026-10-29)

### Internal

- The simple theme no longer imports the CSS of the components removed from `@plone/components`. @pnicolli 
- Updated the cascade layer comment for the `layers.css` route, now `@layers.css`. @sneridagh 

## 1.0.0-alpha.9 (2026-10-06)

### Feature

- Added the `plone-content` cascade layer to the default layer order, between `plone-components` and `utilities`, for block content CSS. @sneridagh [#199](https://github.com/plone/aurora/issues/199)

## 1.0.0-alpha.8 (2026-10-03)

### Internal

- Scan the `@plone/quanta` build for Tailwind classes, instead of the Quanta build in `@plone/components`. @pnicolli
  Scan `@plone/icons` for Tailwind classes, so every icon size utility is generated. @pnicolli 
- The `release` scripts now take the GitHub token from `gh auth token` when `GITHUB_TOKEN` is not set, and run `towncrier` with `uvx` instead of `pipx`. @sneridagh 

## 1.0.0-alpha.7 (2026-09-21)

### Internal

- Updated package repository metadata and towncrier issue links from `plone/volto` to `plone/aurora`. @sneridagh 

## 1.0.0-alpha.6 (2026-07-02)

### Feature

- Added muted-background CSS variable. @sabrina-bongiovanni 

### Bugfix

- Renamed `quanta-lemmon` color to `quanta-lemon`. @arybakov05 [#6656](https://github.com/plone/volto/issues/6656)

### Internal

- Unify Makefile files across the packages. @ionlizarazu 

## 1.0.0-alpha.5 (2026-05-07)

### Internal

- Added AGENTS.md file. @pnicolli 
- Aligned Theming's local formatting and typecheck scripts with the monorepo-wide package script cleanup. 
- Moved `tailwindcss-react-aria-components` into Theming runtime dependencies so published installs include the Tailwind React Aria plugin they use. @sneridagh 

## 1.0.0-alpha.4 (2026-04-16)

### Feature

- Added the left toolbar @pnicolli [#6649](https://github.com/plone/volto/issues/6649)

### Internal

- Tailwind dependencies in catalog. @sneridagh [#7921](https://github.com/plone/volto/issues/7921)

## 1.0.0-alpha.3 (2025-12-23)

### Feature

- Added `--color-brand` since it's used by some libraries (platejs). @sneridagh [#7393](https://github.com/plone/volto/issues/7393)

### Bugfix

- Fixed styles when the main theme is tailwind-based. @pnicolli 

### Internal

- Fixed unused vars linting rule. Fixed all code that violated this rule. @sneridagh [#7395](https://github.com/plone/volto/issues/7395)
- Added `styles/colors.css` to eventually centralize the definition of colors in there. @sneridagh 

## 1.0.0-alpha.2 (2025-09-29)

### Feature

- Add controlpanel overview and schema driven control panels. @ksuess [#6657](https://github.com/plone/volto/issues/6657)
- Added some typography. @ksuess @sneridagh [#7159](https://github.com/plone/volto/issues/7159)
- Added basic CSS layer of `@plone/components` to the theming CSS. @sneridagh [#7220](https://github.com/plone/volto/issues/7220)
- Separated publicui and cmsui styles. @pnicolli [#7225](https://github.com/plone/volto/issues/7225)
- Move the `plone-components` layer one position up, to be after the `utilities` one. @sneridagh [#7236](https://github.com/plone/volto/issues/7236)
- Moved CMSUI utilities out of the `.cmsui` namespace, at least for now. @sneridagh [#7346](https://github.com/plone/volto/issues/7346)

### Internal

- Adjust peer dependencies and engine. @sneridagh

## 1.0.0-alpha.1 (2025-05-24)

### Breaking

- Non-Tailwind CSS approach is now located in `./styles/simple/main.css`. @sneridagh [#6899](https://github.com/plone/volto/issues/6899)

### Feature

- Unifying main CSS for theming Seven in `./styles/main.css`. @sneridagh [#6899](https://github.com/plone/volto/issues/6899)
- Added support for Tailwind. @sneridagh [#6899](https://github.com/plone/volto/issues/6899)
- Added Tailwind utilities for handling sizes for `@plone/components` icons. @sneridagh [#6946](https://github.com/plone/volto/issues/6946)
- Added `tailwindcss-react-aria-components` Tailwind plugin. @sneridagh [#7042](https://github.com/plone/volto/issues/7042)

### Internal

- Remove Storybook. @sneridagh [#6640](https://github.com/plone/volto/issues/6640)
- Update internal `peerDependencies` to include React 19.
  Update TS version. @sneridagh [#6641](https://github.com/plone/volto/issues/6641)
- Use ESlint 9, fix code. @sneridagh [#6775](https://github.com/plone/volto/issues/6775)
- Remove test command. @sneridagh [#6916](https://github.com/plone/volto/issues/6916)

## 1.0.0-alpha.0 (2025-01-24)

### Bugfix

- Added empty main.css.map to avoid RR7 to complain. @sneridagh [#6599](https://github.com/plone/volto/issues/6599)

### Internal

- Initial commit, first steps. @sneridagh [#6409](https://github.com/plone/volto/issues/6409)
- Centralize `tsconfig`. @sneridagh [#6536](https://github.com/plone/volto/issues/6536)

## 1.0.0 (unreleased)
