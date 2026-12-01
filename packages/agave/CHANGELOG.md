# @plone/agave Release Notes

<!-- Do *NOT* add new change log entries to this file.
     Instead create a file in the news directory.
     For helpful instructions, see:
     https://6.docs.plone.org/contributing/index.html#change-log-entry
-->

<!-- towncrier release notes start -->

## 1.0.0-alpha.11 (2026-12-01)

### Bugfix

- Declared the `@plone/theming` dependency, whose stylesheet the Public UI styles import. @sneridagh 

## 1.0.0-alpha.10 (2026-11-06)

### Bugfix

- The Somersault page body gets the theme's inline inset on narrow screens, like the header and breadcrumbs, instead of running to the screen edge. @mpalomaki 

## 1.0.0-alpha.9 (2026-10-06)

### Feature

- Added `styles/content.css` for Agave's block content tokens, loaded in both the Public UI and the CMSUI editor. @sneridagh [#199](https://github.com/plone/aurora/issues/199)

### Internal

- Added Stylelint rules for `styles/content.css`: no `@layer`, and no `:root`, `html`, `body` or bare element selectors. @sneridagh [#200](https://github.com/plone/aurora/issues/200)
- Updated the listing block styles to the block's renamed classnames, `block-listing__item` and its `summary` variation. @sneridagh 

## 1.0.0-alpha.8 (2026-10-03)

### Internal

- The `release` scripts now take the GitHub token from `gh auth token` when `GITHUB_TOKEN` is not set, and run `towncrier` with `uvx` instead of `pipx`. @sneridagh 

## 1.0.0-alpha.7 (2026-09-21)

### Internal

- Updated package repository metadata and towncrier issue links from `plone/volto` to `plone/aurora`. @sneridagh 

## 1.0.0-alpha.6 (2026-07-02)

### Internal

- Unify Makefile files across the packages. @ionlizarazu 

## 1.0.0-alpha.5 (2026-05-07)

### Internal

- Added AGENTS.md file. @pnicolli 
- Aligned Agave's local formatting and typecheck scripts with the monorepo-wide package script cleanup. 

## 1.0.0-alpha.4 (2026-04-16)

### Feature

- Listing block @ebrehault [#7603](https://github.com/plone/volto/issues/7603)

## 1.0.0-alpha.3 (2025-12-23)

### Feature

- Renamed main.css -> publicui.css for placing the publicui CSS in add-ons. @sneridagh [#7426](https://github.com/plone/volto/issues/7426)

### Bugfix

- Better header CSS, give prio to the `@plone/layout` defaults. @sneridagh [#7488](https://github.com/plone/volto/issues/7488)

### Internal

- Fixed unused vars linting rule. Fixed all code that violated this rule. @sneridagh [#7395](https://github.com/plone/volto/issues/7395)

## 1.0.0-alpha.2 (2025-09-29)

### Internal

- Adjust peer dependencies and engine. @sneridagh

## 1.0.0 (unreleased)
