# @plone/layout Release Notes

<!-- Do *NOT* add new change log entries to this file.
     Instead create a file in the news directory.
     For helpful instructions, see:
     https://6.docs.plone.org/contributing/index.html#change-log-entry
-->

<!-- towncrier release notes start -->

## 1.0.0-alpha.21 (2026-12-01)

### Feature

- Added a `SkipLinks` component that lets keyboard and screen reader users jump directly to the main content, navigation, or footer, skipping repeated page chrome. @Wagner3UB 
- Moved `ContentTypesMenu` here from `@plone/publicui`, with a `path` prop, and added the `canEdit`, `canViewContents` and `getMoreMenuData` helpers, so other views can check the same permissions and build the same toolbar. @sneridagh 

## 1.0.0-alpha.20 (2026-12-01)

### Feature

- Added `ScrollRestoration`, which renders the script of React Router's `ScrollRestoration` only on the server and during hydration, for routes that render the whole document. @sneridagh 

### Internal

- Replaced the `RootLoader` imports from the app with `RootLoaderData` from `@plone/types`, so the package no longer depends on being inside the Plone Aurora monorepo. @sneridagh 

## 1.0.0-alpha.19 (2026-11-18)

### Breaking

- `RenderBlocks` and `SomersaultRenderer` now render the `main` region instead of the `__somersault__` block. @sneridagh [#379](https://github.com/plone/aurora/issues/379)

### Bugfix

- The Site setup link of the Personal tools menu points to `/@@controlpanel`. @sneridagh [#429](https://github.com/plone/aurora/issues/429)

## 1.0.0-alpha.18 (2026-11-06)

### Feature

- Below 48rem the header navigation collapses into a menu toggle, which opens the items as a full-width panel under the header. @mpalomaki 
- On phones the header row keeps only the logo, the navigation toggle and the search icon: the login or user tools and the language switcher move into the navigation panel. @sneridagh 
- Show the language icon on the "Manage translations" item of the toolbar More menu. @pnicolli 

### Bugfix

- Skip image scale flattening when `scales` or `download` is missing so Image views do not crash, and render no image for one without a `download` URL. @aryan7081 

## 1.0.0-alpha.17 (2026-10-30)

### Feature

- Registered the `Pagination` component from `@plone/components` in the component registry. @pnicolli 

### Bugfix

- Fixed the "Search site" label staying English in German, because of a wrongly cased key in the German catalog. @sneridagh [#354](https://github.com/plone/aurora/issues/354)

## 1.0.0-alpha.16 (2026-10-30)

### Internal

- Fixed a flaky `MoreMenu` test: it waits for the menu to take the focus before opening the State submenu, which closed when the focus arrived later. @sneridagh 

## 1.0.0-alpha.15 (2026-10-29)

### Feature

- Add a toolbar More menu with workflow, appearance, content management actions and backend-configurable links. @sneridagh 
- Add a toolbar personal tools menu with profile, preferences, site setup, logout and configurable actions. @sneridagh 
- Declared the props of the components registered from `@plone/components` in `ComponentsPropsMap`, so `getComponent` returns them typed, and the type checker rejects overrides that do not take their props. @pnicolli 
- Registered the `@plone/components` components used by Plone Aurora in the registry, so they can be retrieved and overridden with `config.getComponent`. @pnicolli 
- The LanguageSwitcher links each language to the current page in that language, and to the language root only when the page has no translation in it. Reported by @mpalomaki. @sneridagh 
- The `@plone/components` components are rendered from the component registry with `config.getComponent`, so add-ons can override them. @pnicolli 
- With more than three languages, the LanguageSwitcher is a dropdown menu, as a longer row of links does not fit the header. Up to three, it stays a row of links. Sites change the threshold with `config.settings.languageSwitcherMenuThreshold`. `Menu` is now registered in the component registry. @mpalomaki 

### Bugfix

- The LanguageSwitcher highlights the language of the page being read, taken from the first segment of the URL, instead of always the site's default language, and marks it with `aria-current`. @mpalomaki 

### Internal

- Removed the test, spec, and story `exclude` entries from `tsconfig.json` that never matched any file, documenting that `check:ts` type-checks them. @sneridagh 
- The public UI styles import the Quanta palette from `@plone/quanta`, instead of getting it from `@plone/components`' basic theme. @pnicolli 

## 1.0.0-alpha.14 (2026-10-06)

### Feature

- Moved the block model's spatial relationships (category widths, spacing between blocks, nested blocks) from `styles/content-area.css` to `styles/content.css`, which the app loads in both the Public UI and the CMSUI editor. Blocks are now spaced the same in the editor as in the public view. @sneridagh 

## 1.0.0-alpha.13 (2026-10-03)

### Internal

- Import icons from `@plone/icons`. Import Quanta components from `@plone/quanta`. @pnicolli 
- The `release` scripts now take the GitHub token from `gh auth token` when `GITHUB_TOKEN` is not set, and run `towncrier` with `uvx` instead of `pipx`. @sneridagh 

## 1.0.0-alpha.12 (2026-09-29)

### Feature

- Added search widget and header sub-slots. @arybakov05 [#59](https://github.com/plone/aurora/issues/59)
- Added News Item content type view @thet [#6709](https://github.com/plone/aurora/issues/6709)

### Bugfix

- Fixed nested blocks, like paragraphs in a blockquote, table cell or column, being narrowed and centered in the public view instead of filling their container. @sneridagh 

## 1.0.0-alpha.11 (2026-09-21)

### Internal

- Replaced remaining `Seven` references with `Plone Aurora` in code comments. @sneridagh 

## 1.0.0-alpha.10 (2026-09-05)

### Internal

- Added `vite.extend.js` and a dependency audit path to pre-bundle layout runtime dependencies, reducing dev server startup reloads. @arybakov05 
- Declared the catalog-managed i18next version as a peer dependency to keep react-i18next instances unified. @sneridagh 
- Reformatted layout source for compatibility with Prettier 3.8. @sneridagh 

## 1.0.0-alpha.9 (2026-07-02)

### Breaking

- Refactored the `Content` type to properly match the basic Plone types and allow TypeScript to narrow this type automatically. @pnicolli 

### Feature

- Added `ToolbarMenu` component for shadow-DOM-safe menus in the toolbar.
  Wrapped the toolbar in `UNSAFE_PortalProvider` so React Aria overlays render inside the shadow root. @arybakov05 [#6653](https://github.com/plone/volto/issues/6653)
- Added `Component` component. @arybakov05 [#6691](https://github.com/plone/volto/issues/6691)
- Added the view for the Event content type @arybakov05 [#6708](https://github.com/plone/volto/issues/6708)
- Added the view for the Link content type @arybakov05 [#6710](https://github.com/plone/volto/issues/6710)
- Updated block rendering to rely on the Somersault renderer and removed the classic block wrapper fallback. @sneridagh 

### Bugfix

- Improved route error toast typing and messages from React Router response data. @pnicolli @giuliaghisini 

### Internal

- Unify Makefile files across the packages. @ionlizarazu 
- Update to storybook 10. @sneridagh 
- Updated layout app type imports and typecheck setup to use the `@plone/aurora` app alias. @sneridagh 

## 1.0.0-alpha.8 (2026-05-13)

### Feature

- Added first-class generic style field support while preserving `blockWidth` fallback for Plone blocks and explicit width handling for Plate-native blocks. @sneridagh 

## 1.0.0-alpha.7 (2026-05-08)

### Feature

- Enabled public block rendering to resolve schema-driven style fields, including the special `blockWidth` bridge from block config. @sneridagh 

## 1.0.0-alpha.6 (2026-05-07)

### Internal

- Added AGENTS.md file. @pnicolli 
- Aligned Layout's app-aware TypeScript project setup and internal view typings with the monorepo-wide typecheck cleanup. 
- Switched Layout's local `@testing-library/jest-dom` dev dependency to the shared catalog entry to keep test tooling consistent with the monorepo dependency refresh. 

## 1.0.0-alpha.5 (2026-04-16)

### Feature

- Added the left toolbar @pnicolli [#6649](https://github.com/plone/volto/issues/6649)
- Somersault editor support (renderers). @sneridagh [#7921](https://github.com/plone/volto/issues/7921)
- Fixed CSS definition. @sneridagh [#8106](https://github.com/plone/volto/issues/8106)
- Moved basic data fetching to a middleware to allow all loaders and actions to use it @pnicolli 

### Bugfix

- Remove edit button from the preliminary tools. @sneridagh [#8018](https://github.com/plone/volto/issues/8018)
- Hardened `shouldShowToolbar` helper. @sneridagh [#8030](https://github.com/plone/volto/issues/8030)
- Fixed SOMERSAULT_KEY constant, it is centralized now. @sneridagh [#8078](https://github.com/plone/volto/issues/8078)

### Internal

- Updated packages configuration for vite 8. @pnicolli 

## 1.0.0-alpha.4 (2025-12-23)

### Breaking

- @plone/layout reordering refactor. @sneridagh [#7432](https://github.com/plone/volto/issues/7432)

### Feature

- View for the File content type @frapell [#6707](https://github.com/plone/volto/issues/6707)
- Renamed main.css -> publicui.css for placing the publicui CSS in add-ons. @sneridagh [#7426](https://github.com/plone/volto/issues/7426)
- Added ESlint Tailwind plugin for prettifying and wrapping up the classNames in components.
  Amended components classNames by applying the plugin. @sneridagh [#7434](https://github.com/plone/volto/issues/7434)
- View for the Image content type @ebrehault [#7513](https://github.com/plone/volto/issues/7513)
- Added basic content types views management and rendering. @pnicolli 
- Unified Image and File views. @pnicolli 

### Bugfix

- Fix logo retrieval from the site endpoint data in the root loader. @sneridagh [#7427](https://github.com/plone/volto/issues/7427)
- Avoid including always the original size in the Image component. Read now the site config and check if the image has all the sizes available in place. @sneridagh [#7486](https://github.com/plone/volto/issues/7486)
- Better header CSS, centering the navigation sections. @sneridagh [#7488](https://github.com/plone/volto/issues/7488)
- Fix default view on non plone content types. @sneridagh [#7490](https://github.com/plone/volto/issues/7490)
- Added Brain to image component item types. @pnicolli 
- Better CSS for constrained logo images. @pnicolli @sneridagh 
- Fixed Image component types. @pnicolli 
- Fixed styles when the main theme is tailwind-based. @pnicolli 

### Internal

- Fixed unused vars linting rule. Fixed all code that violated this rule. @sneridagh [#7395](https://github.com/plone/volto/issues/7395)
- Linting for remaining TW classNames under callees due to missconfiguration. @sneridagh [#7467](https://github.com/plone/volto/issues/7467)
- Hide tools in prod. @sneridagh 

## 1.0.0-alpha.3 (2025-09-29)

### Feature

- Add Image component and use it in Teaser block. @avoinea [#6689](https://github.com/plone/volto/issues/6689)
- Added sitemap route. @ksuess [#6695](https://github.com/plone/volto/issues/6695)
- Added Breadcrumbs slot. @sneridagh [#7196](https://github.com/plone/volto/issues/7196)
- Separated publicui and cmsui styles. @pnicolli [#7225](https://github.com/plone/volto/issues/7225)
- Move `Pluggables` implementation to `@plone/layout` package. @sneridagh [#7228](https://github.com/plone/volto/issues/7228)
- Added Toast manager. @giuliaghisini [#7333](https://github.com/plone/volto/issues/7333)
- Improved `Tools` "edit" action implementation to support relative paths. @sneridagh [#7346](https://github.com/plone/volto/issues/7346)
- Added language switcher in Seven. @nileshgulia1 [#7352](https://github.com/plone/volto/issues/7352)

### Internal

- Rename `@plone/slots` to `@plone/layout`. @sneridagh [#7119](https://github.com/plone/volto/issues/7119)
- Adapt import to the rearrangement of the @plone/components package structure. @sneridagh [#7185](https://github.com/plone/volto/issues/7185)
- Unified CSS from main build in Storybook. @sneridagh [#7220](https://github.com/plone/volto/issues/7220)
- Update to latest versions. @sneridagh [#7298](https://github.com/plone/volto/issues/7298)
- Fix URL in README. @stevepiercy [#7360](https://github.com/plone/volto/issues/7360)
- Upgrade to Storybook 9. @sneridagh [#7371](https://github.com/plone/volto/issues/7371)
- Remove circular dependency on layout<->blocks. @sneridagh [#7372](https://github.com/plone/volto/issues/7372)
- Adjust peer dependencies and engine. @sneridagh

## 1.0.0-alpha.2 (2025-05-24)

### Feature

- 'Improved `Container` Tailwind component, added `width` variant. @sneridagh [#6927](https://github.com/plone/volto/issues/6927)
- Temporal convenience links in tools. @sneridagh [#7040](https://github.com/plone/volto/issues/7040)
- Make login/logout/edit convenince links RAC links with '@plone/components/tailwind' @ksuess [#7087](https://github.com/plone/volto/issues/7087)

### Internal

- Use ESlint 9, fix code. @sneridagh [#6775](https://github.com/plone/volto/issues/6775)
- Use `Container` Tailwind component in Header. @sneridagh [#6899](https://github.com/plone/volto/issues/6899)
- Added vitest config to not fail if no test is present. @sneridagh [#6916](https://github.com/plone/volto/issues/6916)

### Documentation

- Update Storybook. @sneridagh [#6940](https://github.com/plone/volto/issues/6940)

## 1.0.0-alpha.1 (2025-02-08)

### Breaking

- Move the styles to `./styles/main.css`. @sneridagh [#6636](https://github.com/plone/volto/issues/6636)

### Internal

- Update Storybook version. @sneridagh [#6640](https://github.com/plone/volto/issues/6640)
- Update internal `peerDependencies` to include React 19.
  Update TS version. @sneridagh [#6641](https://github.com/plone/volto/issues/6641)

## 1.0.0-alpha.0 (2025-01-24)

### Bugfix

- Unify the ESlint config. @sneridagh [#6599](https://github.com/plone/volto/issues/6599)

### Internal

- Initial commit, first steps. @sneridagh [#6409](https://github.com/plone/volto/issues/6409)
- Centralize `tsconfig`. @sneridagh [#6536](https://github.com/plone/volto/issues/6536)

## 1.0.0 (unreleased)
