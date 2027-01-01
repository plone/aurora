# @plone/layout Release Notes

<!-- Do *NOT* add new change log entries to this file.
     Instead create a file in the news directory.
     For helpful instructions, see:
     https://6.docs.plone.org/contributing/index.html#change-log-entry
-->

<!-- towncrier release notes start -->

## 1.0.0-alpha.30 (2027-01-01)

### Feature

- Added `useSessionRenewal`, which keeps the user logged in while a page is open, for the layouts of an app. @sneridagh [#657](https://github.com/plone/aurora/issues/657)
- Gave the blocks on both sides of a change of block theme more room, `80px` or `60px` on small screens, and joined consecutive blocks with the same theme into one band. Themes change the room with `--block-theme-spacing`. The editor now shows the same room as the published page. @sneridagh [#668](https://github.com/plone/aurora/issues/668)

### Bugfix

- Fixed the band of an indented block with a block theme, such as a list item, which started at its indent instead of at the edge. @sneridagh 

### Documentation

- Documented `--block-indent` and `--block-indent-margin`, which the framework sets on an indented block. @sneridagh 

## 1.0.0-alpha.29 (2026-12-24)

### Feature

- Added a Related Items slot component, which lists the related items of the content as links below it. Hide it or replace it through the slots API. @Cabonie @sneridagh [#64](https://github.com/plone/aurora/issues/64)
- Added the Catalan, Spanish and Brazilian Portuguese translations. @sneridagh 

### Internal

- Adapted the acceptance test of the More menu to the new History view. @sneridagh [#120](https://github.com/plone/aurora/issues/120)
- Adapted the acceptance test of the More menu to the new page of the rules of a folder. @sneridagh [#634](https://github.com/plone/aurora/issues/634)

## 1.0.0-alpha.28 (2026-12-24)

### Bugfix

- Fixed the `Image` component for relation fields such as `preview_image_link`: it now shows the linked image as `imageField` of a content item, or given as `item`, in both serializations, one summary (plone.restapi) or a list with one summary (Nick). @sneridagh [#603](https://github.com/plone/aurora/issues/603)
- Reordered the main footer's markup to logo, links, message, powered-by, matching the visual order Agave's grid already placed them in, so the screen reader and tab order follow the same sequence. @Wagner3UB 

## 1.0.0-alpha.27 (2026-12-10)

### Feature

- The links of the items of the types in `config.settings.downloadableObjects` (`File` by default, as in Volto) point to their file's download, and those in `config.settings.viewableInBrowserObjects` (empty by default) to the file opened in the browser, for anonymous users. @ericof [#591](https://github.com/plone/aurora/issues/591)
- The default view shows the fields of a content without blocks, like Volto's: each field of its content type, by fieldset, with its label and its value, leaving out the categorization, dates, ownership and settings fieldsets. The values render with view widgets, ported from Volto and registered in `config.widgets.views`, which `getViewWidget` looks up for a field. `getContentView` gives the view of a content, and `showsContentFields` whether it shows its fields. @ericof [#598](https://github.com/plone/aurora/issues/598)

### Bugfix

- The default content type icons are merged under the icons already set in `config.settings.contentIcons`, so an icon that an add-on sets before `@plone/layout` loads is kept. @ericof [#589](https://github.com/plone/aurora/issues/589)
- The Breadcrumbs slot reads `config.settings.hideBreadcrumbs` each time it renders, so a list that an add-on assigns after `@plone/layout` loads hides breadcrumbs for its content types. @ericof [#590](https://github.com/plone/aurora/issues/590)

## 1.0.0-alpha.26 (2026-12-09)

### Internal

- Added an acceptance test for the custom site logo, shown through the Aurora proxy. @sneridagh 

## 1.0.0-alpha.25 (2026-12-06)

### Feature

- Toasts can have an action button, such as Undo, and a timeout: the `show` toast utility takes `{ timeout }` and returns the toast's key, and the new `close` utility closes a toast by its key. @Humanaice 

### Bugfix

- Fixed images without a width and a height, such as an image just uploaded in the editor, that were squashed to 150 pixels high: `Image` drops `auto` from their `sizes`. @sneridagh 

## 1.0.0-alpha.24 (2026-12-04)

### Feature

- Added the `belowTitle` slot, rendered right after the page title of a Plate document, for example for a byline. Its components get the `content` and `location` props. @sneridagh 

### Bugfix

- Fixed the Image view loading a larger scale than it renders by setting the `sizes` attribute. @sneridagh 

## 1.0.0-alpha.23 (2026-12-03)

### Bugfix

- Declare the dependencies on the other `@plone/*` packages as caret ranges (`workspace:^`), not exact versions: a project that installs a newer release of one of them no longer gets two copies of it, such as two configuration registries of `@plone/registry`. @sneridagh 

## 1.0.0-alpha.22 (2026-12-03)

### Breaking

- Every selector in the frame styles (`header.css`, `content-area.css`, `footer.css`, `publicui.css`) and in the slot, view and `EventDetails` CSS Modules is wrapped in `:where()`, so it has zero specificity: a rule later in the `plone-layout` layer now wins over them, whatever its own specificity. The CSS Modules moved to the nested `plone-layout.modules` layer, so the frame styles still win over them whatever order the sheets load in. The event view switches to one column at a `content` container width of 48rem, instead of a 768px viewport, so it follows the room the toolbar leaves. Borders read `--border`, the search widget's focus outline `--ring` and the language menu's background `--popover`, instead of literal or Quanta colours. @deodorhunter 
- The content styles lay out the stack of blocks: each block is full width and flush at the top, and the gap after it is its own bottom padding, `--block-spacing-after`, so a block's background (the new `--block-background`) includes it, which defaults to the new `--block-spacing`. `--block-bottom-spacing` is renamed `--block-spacing-after`, and a block no longer passes it, nor its `--block-background`, on to the blocks nested in it: both are registered as non-inherited custom properties. `--justify-items` falls back to `stretch` instead of `start`. Removed rules that matched nothing: the `.block.narrow`, `.block.default` and `.block.layout` widths, `.content-area > .block`, the invalid `@property --block-width` and `main { grid-area }`. @danalvrz 
- The frame CSS (`header.css`, `content-area.css`, `footer.css`) and the slot and view CSS Modules moved from the `custom` layer to the new `plone-layout` layer, so a theme's rules in `custom` now win over them. Fixed `header.css`, `content-area.css` and `footer.css` being imported inside a `@layer` block, which browsers ignore. @deodorhunter 

### Feature

- Add `PortalScope`, which renders the react-aria overlays below it (menus, popovers) inside a given element. The Toolbar's pieces carry `part` attributes (`toolbar`, `toolbar-buttons`, `toolbar-region`, `toolbar-button`, `popover`) for themes to style with `#toolbar::part(...)`, and the `--plone-toolbar-*` variables are documented. @deodorhunter 
- Added the `--gutter` and `--content-spacing` tokens: the room on both sides of the page, and between the content and the header and footer. Added the `DocumentTitle` component, the page title of views without blocks, which renders the title block's markup. A full width block has no gutter, so it uses the whole width. The event view and its details panel have the stable `event-view` and `event-details` classes, for themes to target. @danalvrz 
- Added the default Plone icons in a `public` folder (`favicon.ico`, `icon.svg`, `apple-touch-icon.png`, `android-chrome-192x192.png` and `android-chrome-512x512.png`), and `iconLinks` in `@plone/layout/helpers/iconLinks`, the links to the icons and the web app manifest for the layout routes. @sneridagh 
- Block themes color the whole block. On an element with `data-surface="block"`, `content.css` maps volto-light-theme's block theme properties onto the element (`--theme-color` and `--theme-foreground-color`, both required, set `--background` and `--foreground`; the optional ones set `--muted-foreground` and `--card`) and paints it, as a band with room at the top and room before the next block when it is a piece of the stack. The roles and the brand are re-pointed on its children, and `--theme-accent-color` (Aurora only) sets them. The theme's values must not point at `--background`, `--foreground`, `--card`, `--card-foreground`, `--border`, `--input`, `--muted` or `--muted-foreground`, which follow the theme on the element; they may point at the roles, the brand and any other token. A block that paints its theme on a part of its own sets `--block-theme-paint: transparent` and `--block-theme-spacing-before: 0`. Aurora only: Volto doesn't load this file. @deodorhunter 
- The frame draws the focus ring of the header, the footer and the content area with the contract's `--ring`, `--ring-width` and `--ring-offset`, in the `plone-layout` layer: above the basic link styles of `@plone/components`, which remove the outline, and below `utilities`, so Tailwind and shadcn components keep a single focus indicator. @deodorhunter 
- The header and footer of the `App` slot carry `data-surface="header"` and `data-surface="footer"`, so the theme's derived tokens follow their own colours, and the frame paints them with their own `--background` and `--foreground`: a theme gives them their own colours by setting the two tokens. @deodorhunter 

### Bugfix

- Fixed the styles of the toolbar menus, with styles shared in `ToolbarMenu.css`, and their keyboard navigation: Tab closes the menu and moves the focus to the element after the trigger. Improved the accessibility of the add content and personal tools menus, with the log out link next to the user name. Added the `ToolbarBackButton` component for the back button of the toolbar, and the missing German translations. @giuliaghisini [#533](https://github.com/plone/aurora/issues/533)
- On phones, the navigation panel is opaque: it lays the header's colour over the page's (`--popover`), so a translucent header no longer lets the page show through the open menu. @deodorhunter 
- The page description no longer reads the undefined `--text-color-base`, so a theme's description colour applies in the Public UI. @deodorhunter 
- The phone menu toggle and the language switcher no longer read the undefined `--accent-color`: the trigger and toggle take `--brand` when hovered or expanded, and a hovered or focused menu item takes the `--accent` fill with `--accent-foreground` text. @deodorhunter 
- The submit button of the header search widget has an accessible name, so axe no longer reports `button-name` on every page with the header. @sneridagh 

### Internal

- Removed frame rules that matched nothing: the `.header-logo-nav-tools-wrapper` and `.breadcrumbs` rules nested in the header's own wrapper, the main footer's `.block-inner-container` rules, and a navigation panel rule written to outrank an Agave selector that no longer exists. @deodorhunter 
- The `selector-max-specificity` gate now covers `styles/content.css`, so the content styles stay at zero specificity. @deodorhunter 
- The skip links' CSS Module is in the nested `plone-layout.modules` layer with zero specificity, like layout's other CSS Modules, instead of `custom`, so themes override it. @deodorhunter 

### Documentation

- Document the spacing around blocks in the block anatomy page, and add the theming changes of this release to the upgrade guide: the `plone-layout` layer, zero specificity, `data-surface`, the search page hook classes, the overlays inside `.app-slot` and the toolbar parts. @deodorhunter 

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
