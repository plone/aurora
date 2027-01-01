# @plone/publicui Release Notes

<!-- Do *NOT* add new change log entries to this file.
     Instead create a file in the news directory.
     For helpful instructions, see:
     https://6.docs.plone.org/contributing/index.html#change-log-entry
-->

<!-- towncrier release notes start -->

## 1.0.0-alpha.22 (2027-01-01)

### Feature

- The session is renewed while a public page is open. @sneridagh [#657](https://github.com/plone/volto/issues/657)

### Internal

- Covered the room on a change of block theme in the `no-agave` acceptance tests. @sneridagh [#668](https://github.com/plone/volto/issues/668)

## 1.0.0-alpha.21 (2026-12-24)

### Feature

- Added the Catalan, Spanish and Brazilian Portuguese translations. @sneridagh 

### Bugfix

- Fixed the links to files of anonymous visitors, such as those in a listing or the search results: they download or open the file instead of showing an error. @sneridagh 

## 1.0.0-alpha.20 (2026-12-24)

### Internal

- The Open Graph image of a `preview_image_link` relation is now read with the shared `getRelationImage` helper of `@plone/helpers`. @sneridagh [#603](https://github.com/plone/volto/issues/603)

## 1.0.0-alpha.19 (2026-12-10)

### Feature

- The titles of the search results link to the files of the types in `config.settings.downloadableObjects` and `config.settings.viewableInBrowserObjects` for anonymous users. @ericof [#591](https://github.com/plone/volto/issues/591)
- The content route loads the schema of the content type, as `contentSchema`, for a content without blocks that the default view shows, so the view can show its fields. It loads it for logged-in users only, since the backend refuses it to anonymous visitors. @ericof 

## 1.0.0-alpha.18 (2026-12-09)

### Bugfix

- Read the Open Graph image of `preview_image_link` when the backend returns the relation as a list, as Nick does. @sneridagh 

## 1.0.0-alpha.17 (2026-12-03)

### Bugfix

- Declare the dependencies on the other `@plone/*` packages as caret ranges (`workspace:^`), not exact versions: a project that installs a newer release of one of them no longer gets two copies of it, such as two configuration registries of `@plone/registry`. @sneridagh 

## 1.0.0-alpha.16 (2026-12-03)

### Breaking

- The Public UI frame styles in `styles/publicui.css` are wrapped in `:where()`, so they have zero specificity: a rule later in the `plone-layout` layer now wins over them, whatever its own specificity. @deodorhunter 

### Feature

- Added the canonical link, the `hreflang` alternates of a multilingual site with `x-default`, Open Graph and Twitter tags to the head of the public content pages, with the SEO fields (`seo_title`, `seo_description`, `seo_canonical_url`, `seo_noindex`) where a site has them. The Open Graph image comes from the `opengraph_image` or `preview_image` field, the image that `preview_image_link` links to, or the `image` field. Add-ons add their own tags, like structured data (JSON-LD), with `contentMetaTags` utilities. @sneridagh [#476](https://github.com/plone/volto/issues/476)
- Linked the site icons, the `apple-touch-icon` and the web app manifest with `iconLinks` from `@plone/layout`, so that add-ons can override the icons with their `public` folder. @sneridagh 
- The header and footer of the Public UI carry `data-surface="header"` and `data-surface="footer"`, so the theme's derived tokens follow their own colours, with acceptance tests that a theme's `--border-mix` and `--primary` reach every surface. @deodorhunter 
- The overlays of the page, such as the language switcher's menu, render inside `.app-slot` instead of `body`, so they take the theme's colours, font and line height. @deodorhunter 
- The search and sitemap pages render their title with `DocumentTitle`, so it's styled like the title block. @danalvrz 

### Bugfix

- Removed the `secondary` class from the contents link in the toolbar. @giuliaghisini [#533](https://github.com/plone/volto/issues/533)
- Moved the search results styles from the `custom` layer to `plone-layout`, with the other framework layout styles, so a theme in `custom` overrides them. @deodorhunter 
- The search and sitemap pages keep the default content width without Tailwind: their container has the new `default-container-width` class, plain CSS that reads `--default-container-width`. @deodorhunter 
- The search page styles have zero specificity (every selector in `:where()`, gated by stylelint) and sit in the nested `plone-layout.modules` layer, with no unlayered rules left: a theme in `custom` restyles every part, the result titles included. They read contract tokens only (`--brand` for the result titles and the current page, `--ring` for focus, `--input` for the field and the sort select, `--primary` for the submit button, which now has a default look without a theme), and the field, the submit button and the result titles carry the global class names `search-field`, `search-submit` and `search-result-title` for themes. Added acceptance tests for the search page. @deodorhunter 

### Internal

- Added acceptance tests for the Public UI without Agave built with `PLONE_NO_AGAVE=1`, in their own CI job. The tests also inject the CSS of a plain theme. @deodorhunter 
- Replaced the private `@plone/test-theme` package and the `plain-theme` acceptance project with CSS fixtures that the `no-agave` tests inject. @deodorhunter 
- The `publicui.css` styles moved from the `custom` layer to the new `plone-layout` layer. @deodorhunter 
- The search page's narrow layout (stacked form and results bar) is now a container query on the `content` container instead of a viewport media query, so it follows the room the content area really has. @deodorhunter 

## 1.0.0-alpha.15 (2026-12-01)

### Feature

- Moved `ContentTypesMenu` to `@plone/layout`, and the toolbar shows the Contents button only to users with the `folderContents` action. @sneridagh 
- Rendered the `SkipLinks` component at the top of the public site, and made the main content, navigation and footer landmarks focusable targets for it. @Wagner3UB 

## 1.0.0-alpha.14 (2026-12-01)

### Bugfix

- Fixed the public site shell's `#main` id pointing at the whole page wrapper (header, content and footer together) instead of the content area, by renaming the wrapper to `#page-shell` and turning the content area into a real `<main>` landmark. @Wagner3UB 

## 1.0.0-alpha.13 (2026-12-01)

### Bugfix

- Fixed the React warning "Encountered a script tag while rendering React component" when navigating between the public UI, the CMS UI and the contents view. @sneridagh 

### Internal

- Replaced the imports from the app with `@plone/react-router/context`, `@plone/react-router`, `@plone/types` and `@plone/registry/styles/*`, so the package no longer depends on being inside the Plone Aurora monorepo. @sneridagh 

## 1.0.0-alpha.12 (2026-11-18)

### Internal

- Fixed the "Toolbar add menu" visual test, which pressed the only toolbar button and stopped finding it once the toolbar got its More and Personal tools menus. @sneridagh 

## 1.0.0-alpha.11 (2026-11-06)

### Feature

- Show the toolbar "Add content" types menu in a bottom sheet on mobile viewports, like the personal tools and More menus. @sneridagh 

## 1.0.0-alpha.10 (2026-10-30)

### Feature

- Added `SearchResults` and `SearchPagination` components for the public search page. Results show a content type label, a linked title, and the description; pagination renders crawlable previous/next and numbered page links that preserve the active query. Styling uses themeable CSS tokens so it can be re-themed. @nils-pzr 
- Added a sort selector to the search results (relevance, date, title). The choice is kept in a `sort` query parameter, resets paging to the first page, and is preserved across pagination. @nils-pzr 
- Aligned the search page layout with the Agave design: a search field with a submit button on the page, a results bar with the count and the sort selector, results with a content type label, date and highlighted terms, an empty state, and centered pagination with labeled previous and next links. @pnicolli 
- The search page reserves the scrollbar gutter (`scrollbar-gutter: stable`), so its width no longer shifts when the result height changes, for example, when the result count changes. @nils-pzr 
- The search results show a loading state (`aria-busy` and a "Searching…" status) while a new query, sort order, or page is fetched. @nils-pzr 
- The search route accepts a `path` query parameter to scope the results to a subtree, and the header search widget scopes searches to the current language root on multilingual sites. @nils-pzr 
- The search route now honours the site's search settings (`use_site_search_settings`), matching Volto, and improves accessibility: the search form is a `search` landmark, the results are a named region, and the result count is a `role="status"` live region. @nils-pzr 

### Bugfix

- Added `data-locale` with the interface language to `<html>`, so the client starts in the language the server detected. @sneridagh [#354](https://github.com/plone/volto/issues/354)

## 1.0.0-alpha.9 (2026-10-29)

### Breaking

- Renamed the `layers.css` route to `@layers.css`, following the resource route naming convention: the root middleware no longer loads the content for it, which saves three backend requests on every page load. Update any stylesheet link to `/layers.css`. @sneridagh 

### Feature

- Add the More menu to the content toolbar. @sneridagh 
- Show personal tools in the authenticated toolbar. @sneridagh 
- The `@plone/components` components are rendered from the component registry with `config.getComponent`, so add-ons can override them. @pnicolli 

### Bugfix

- Fixed the public UI content being wrapped in `.content-area` twice. The route wrapper is now `.main-slot`, and the search and sitemap routes have their own `.content-area`. @sneridagh [#230](https://github.com/plone/volto/issues/230)

### Internal

- Removed the test, spec, and story `exclude` entries from `tsconfig.json` that never matched any file, documenting that `check:ts` type-checks them. @sneridagh 

## 1.0.0-alpha.8 (2026-10-03)

### Internal

- Added visual regression tests for the site frame and the toolbar add menu. @sneridagh [#199](https://github.com/plone/volto/issues/199)
- Import icons from `@plone/icons`. Import Quanta components from `@plone/quanta`. @pnicolli 
- The `release` scripts now take the GitHub token from `gh auth token` when `GITHUB_TOKEN` is not set, and run `towncrier` with `uvx` instead of `pipx`. @sneridagh 

## 1.0.0-alpha.7 (2026-09-29)

### Feature

- Added a sharing link to the toolbar. @jmevissen [#29](https://github.com/plone/volto/issues/29)

## 1.0.0-alpha.6 (2026-09-21)

### Internal

- Updated package repository metadata and towncrier issue links from `plone/volto` to `plone/aurora`. @sneridagh 

## 1.0.0-alpha.5 (2026-09-05)

### Internal

- Adapted routes to React Router v8's renamed loader/action context fields and `meta()` match shape. @sneridagh 
- Declared the catalog-managed i18next version as a peer dependency to keep react-i18next instances unified. @sneridagh 

## 1.0.0-alpha.4 (2026-07-02)

### Feature

- Added content types menu to the toolbar.
  Added `ContentFolderishCondition` helper for slots.
  Added German translations. @arybakov05 [#6653](https://github.com/plone/volto/issues/6653)
- Added a toolbar button that opens the contents view for the current public page. @pnicolli @giuliaghisini 

### Bugfix

- Fix toolbar edit button pointing to stale URL on client-side navigation. @iFlameing 

### Internal

- Unify Makefile files across the packages. @ionlizarazu 
- Updated Public UI route imports and typecheck setup to use the `@plone/aurora` app alias. @sneridagh 

## 1.0.0-alpha.3 (2026-05-07)

### Internal

- Added AGENTS.md file. @pnicolli 
- Aligned PublicUI's app-aware TypeScript project setup and route typing with the monorepo-wide typecheck cleanup. 
- Switched PublicUI's local `@testing-library/jest-dom` dev dependency to the shared catalog entry to keep test tooling aligned with the monorepo dependency refresh. 

## 1.0.0-alpha.2 (2026-04-16)

### Feature

- Added the left toolbar @pnicolli [#6649](https://github.com/plone/volto/issues/6649)
- Moved the initialize client to the middleware from the config. @sneridagh [#8108](https://github.com/plone/volto/issues/8108)
- Moved basic data fetching to a middleware to allow all loaders and actions to use it @pnicolli 

### Internal

- Refactored to use context in all loaders and actions. @pnicolli 

## 1.0.0-alpha.1 (2025-12-23)

### Feature

- Renamed main.css -> publicui.css for placing the publicui CSS in add-ons. @sneridagh [#7426](https://github.com/plone/volto/issues/7426)
- Added ESlint Tailwind plugin for prettifying and wrapping up the classNames in components.
  Amended components classNames by applying the plugin. @sneridagh [#7434](https://github.com/plone/volto/issues/7434)

### Bugfix

- Get `/layers.css` always from the root. @sneridagh [#7490](https://github.com/plone/volto/issues/7490)

### Internal

- Fixed unused vars linting rule. Fixed all code that violated this rule. @sneridagh [#7395](https://github.com/plone/volto/issues/7395)
- @plone/layout reordering refactor. Adapt imports. @sneridagh [#7432](https://github.com/plone/volto/issues/7432)
- Use a single folder for autogenerated files. @pnicolli 

## 1.0.0-alpha.0 (2025-09-29)

### Feature

- Added sitemap route. @ksuess [#6695](https://github.com/plone/volto/issues/6695)
- Moved public ui routes to a new add-on to allow for easier customization @pnicolli [#6896](https://github.com/plone/volto/issues/6896)
- Unified the `quanta` app into the `seven` app. @pnicolli [#6902](https://github.com/plone/volto/issues/6902)
- Prepare publicui layout route for react aria (link) components @ksuess [#7087](https://github.com/plone/volto/issues/7087)
- Separated publicui and cmsui styles. @pnicolli [#7225](https://github.com/plone/volto/issues/7225)
- Added Search Page route @SaraBianchi [#7349](https://github.com/plone/volto/issues/7349)

### Bugfix

- Fixed the load of the default layers ensuring they are on top, using a React 19 managed `<link>`. @sneridagh [#7365](https://github.com/plone/volto/issues/7365)

### Internal

- Added vitest config to not fail if no test is present. @sneridagh [#6916](https://github.com/plone/volto/issues/6916)
- Rename `@plone/slots` to `@plone/layout`. @sneridagh [#7119](https://github.com/plone/volto/issues/7119)
- Update to latest versions. @sneridagh [#7298](https://github.com/plone/volto/issues/7298)
- Add `@testing-library/react` to the catalog. @sneridagh [#7372](https://github.com/plone/volto/issues/7372)
- Adjust peer dependencies and engine. @sneridagh

## 1.0.0 (unreleased)
