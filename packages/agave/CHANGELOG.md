# @plone/agave Release Notes

<!-- Do *NOT* add new change log entries to this file.
     Instead create a file in the news directory.
     For helpful instructions, see:
     https://6.docs.plone.org/contributing/index.html#change-log-entry
-->

<!-- towncrier release notes start -->

## 1.0.0-alpha.17 (2026-12-24)

### Feature

- Styled the related items below the content, as rows below a rule. @sneridagh [#64](https://github.com/plone/aurora/issues/64)

## 1.0.0-alpha.16 (2026-12-24)

### Internal

- Noted that the main footer's grid-area assignments must stay in sync with its DOM order, set in `@plone/layout`'s `MainFooter.tsx`, to keep the visual and reading order aligned. @Wagner3UB 

## 1.0.0-alpha.15 (2026-12-09)

### Bugfix

- Indented the h4, h5 and h6 entries of the table of contents with the spacing scale. @sneridagh 

## 1.0.0-alpha.14 (2026-12-06)

### Feature

- Declared Agave's skins, Default and Nieve, in `config.settings.skins`. A theme on top of Agave replaces them with its own. @Humanaice 
- Show the image of a teaser aligned left or right beside its text, when the teaser is wide enough. A narrow teaser and a teaser aligned center keep the image above the text. @sneridagh 

## 1.0.0-alpha.13 (2026-12-03)

### Bugfix

- Declare the dependencies on the other `@plone/*` packages as caret ranges (`workspace:^`), not exact versions: a project that installs a newer release of one of them no longer gets two copies of it, such as two configuration registries of `@plone/registry`. @sneridagh 

## 1.0.0-alpha.12 (2026-12-03)

### Breaking

- Agave no longer recomputes the derived tokens in the header and the footer: `@plone/theming` recomputes the lines, `--muted` and the muted text there. Teasers and callouts are no longer re-scoped surfaces. The roles (`--primary`, `--secondary`, `--accent`, `--ring` and their `-foreground`) are set on `.app-slot` and `.content-area`, and the header and footer take them from per-surface role tokens declared there (`--header-primary`, `--footer-accent`…), which default to the page's roles. A skin that set a region's `--brand` to change its focus ring, or relied on a region-local `--secondary` or `--accent`, now sets the matching per-surface token on `.app-slot` instead. On a block theme (`data-surface="block"`), Agave's card, quote and callout fills, its separator colour and, in Nieve, its rules follow the theme, and its heading colour and callout and teaser re-scopes leave the theme's colours alone. @deodorhunter 
- Agave no longer registers the skin tuner, which showed on every page of a site with Agave. Add `@plone/skin-tuner` to a demo site to get it. @Humanaice 
- Agave's `--radius-lg` is now `--card-radius` and `--tracking-tight` is now `--title-tracking`, and the focus ring comes from the `@plone/theming` base: the old names are Tailwind's, so declaring them changed every `rounded-lg` and `tracking-tight` in the Public UI. @deodorhunter 
- Every selector in Agave's styles is wrapped in `:where()`, so it has zero specificity: a theme or add-on rule later in the same cascade layer now wins over Agave's, whatever its own specificity. @deodorhunter 

### Bugfix

- Production builds lowered `light-dark()` into variables defined only where `color-scheme` is declared, on `.app-slot`, so every colour token was invalid in the editor. `.content-area` now declares `color-scheme` too. @deodorhunter 
- The search field has one border again: Agave styles the field's wrapper (`.search-field`), a muted pill like the header's, instead of giving the input inside it a second border and a second focus ring. The submit button is a pill, and result titles take the listing title size. The `.tileItem`, `.tileBody`, `.tileFooter`, `.noResults` and `.tileHeadline` rules, which no markup uses since the search page restyle, are removed. @deodorhunter 

### Internal

- Agave is rebuilt on the token contract of `@plone/theming` and the block stack of `@plone/layout`. Its token values and skins are in `styles/tokens.css`, and its block styles in `styles/content.css`, which the app loads in both the Public UI and the editor, so the content looks the same in both. `styles/publicui.css` styles the page frame, in the `custom` layer. The Default skin is glassy: the quote is glass over the page's gradient, the callout is tinted with the gradient's bloom colour, and teasers are glass cards that lift on hover by `--card-lift`. The Nieve skin is monochrome and square, and applies with `data-skin="nieve"` on `<html>`. The title and the navigation align separately (`--align`, `--nav-align`): Default has a left aligned title and a centred navigation, centred on the page. Logging in and out are pills: logging in is the primary action, logging out the secondary. Sizes come from token scales: spacing from `--space`, type from `--font-size` and `--type-scale`, plus line height, radius, tracking, control and icon size tokens. Headings follow one ramp from h6, at the body size, and the room above a heading is 1.5 times its size. Responsive rules are container queries on the header, footer and content containers, and a centred navigation is a style query on `--nav-align`, which replaces the `--header-columns` token. Full width blocks keep the page gutter (`--full-width-gutter: keep`); a skin can let them run to the edges. The colour tokens carry their dark values: `data-mode="dark"` on `<html>` switches the Public UI to them, while the editor's content stays light, and nothing sets it yet. `data-sticky="on"` on `<html>` makes the header sticky, and nothing sets it yet either. @danalvrz 
- Agave sets token values only, with zero specificity (`:where()` on the token rules), and `@plone/theming` owns the definitions; the unread `--page-background` and `--label-transform` tokens are removed, and the Nieve skin comments no longer say it is switched off. @deodorhunter 
- Removed the temporary Xmas skin (`styles/xmas.css`): it is now the default skin of `@plone/xmas-theme`, a theme built on top of Agave. @Humanaice 
- The Agave header no longer styles a link that is a direct child of `.header-tools`: the header tools render no such link (the tools sit in `.header-tools-collapsible`, next to the search form), so the rule matched nothing. @deodorhunter 
- The Default and Nieve skins no longer name Figtree, Geist and Geist Mono, which nothing loaded outside the dev-only SkinTuner, so their font stacks start with the bundled Funnel. The 18 unused static Funnel font files are removed, since the three variable files cover every weight from 300 to 800, and the SIL Open Font License text for Funnel ships next to the fonts. The variable files have names without brackets, such as `FunnelSans-Variable.woff2`, and the `@font-face` rules declare them as plain `woff2`. @deodorhunter 
- The phone header keeps the menu toggle next to the tools now that the `@plone/layout` frame sits in the `plone-layout` layer, below Agave's rules. @deodorhunter 

### Documentation

- Add the "Create a theme on top of Agave" guide: token values, role tokens for dark bands, skins, block and frame styles, and Tailwind with shadcn components. @Humanaice 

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
