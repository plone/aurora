# @plone/aurora Release Notes

<!-- Do *NOT* add new change log entries to this file.
     Instead create a file in the news directory.
     For helpful instructions, see:
     https://6.docs.plone.org/contributing/index.html#change-log-entry
-->

<!-- towncrier release notes start -->

## 1.0.0-alpha.42 (2027-01-01)

### Breaking

- Renamed the `auth_seven` cookie to `aurora_auth`, which now has the id of the session next to the token. Every user has to log in once more. To read the token, use `getAuthFromRequest`, and to log a user in, `setAuthOnResponse`. See the upgrade guide. @sneridagh [#657](https://github.com/plone/aurora/issues/657)

### Feature

- The root loader gives the time until the session ends, and a form that is submitted without a session gets an answer from its action, instead of a redirect to the login page. @sneridagh [#657](https://github.com/plone/aurora/issues/657)

### Bugfix

- A user who opens an image or a file without permission to see it stays logged in. @sneridagh [#657](https://github.com/plone/aurora/issues/657)
- Fixed the migration of pages made in Volto, which lost the theme of the text blocks. @sneridagh [#660](https://github.com/plone/aurora/issues/660)

### Documentation

- Documented which themes a page made in Volto keeps in Plone Aurora. @sneridagh [#660](https://github.com/plone/aurora/issues/660)
- Documented the room on a change of block theme, and how to upgrade blocks that paint their theme themselves. @sneridagh [#668](https://github.com/plone/aurora/issues/668)

## 1.0.0-alpha.41 (2027-01-01)

### Feature

- Pages made in Volto keep their grids, tables, tables of contents, descriptions and accordions (of `@eeacms/volto-accordion-block`), which become the blocks of the Plate editor, with the blocks inside them. A block that isn't registered stays in the page as an unknown block, instead of being left out. A `somersaultBlockMigration` utility gets `migrateBlock`, to migrate the blocks inside a container, and can return `null` to leave a block out. @sneridagh [#657](https://github.com/plone/aurora/issues/657)
- Added the `params` key to the expanders in `config.settings.apiExpanders`, which sends parameters to the expanded components, such as `expand.inherit.behaviors`. @sneridagh [#659](https://github.com/plone/aurora/issues/659)

### Documentation

- Documented how to send parameters to an expander in "Add expanders to the content request". @sneridagh [#659](https://github.com/plone/aurora/issues/659)

## 1.0.0-alpha.40 (2026-12-24)

### Feature

- Added the `migrateContent` utility, which runs the registered content migrations on content that a route loads itself, such as an old version of a page. @sneridagh [#120](https://github.com/plone/aurora/issues/120)
- Added the `version` query parameter to the public pages, as in `/my-page?version=2`, which shows that version of the content. Used by "View this revision" in the History view. @mliebischer @sneridagh [#120](https://github.com/plone/aurora/issues/120)

### Internal

- The releases use npm's staged publishing, documented in the release guide. @sneridagh 

### Documentation

- Added a how-to guide to hide, replace, or style the related items below the content. @Cabonie @sneridagh [#64](https://github.com/plone/aurora/issues/64)

## 1.0.0-alpha.39 (2026-12-24)

### Feature

- Read the default block width of a migrated block from its schema with its enhancers. @sneridagh [#571](https://github.com/plone/aurora/issues/571)

### Documentation

- Documented how to enhance the schema of a block. @sneridagh [#571](https://github.com/plone/aurora/issues/571)
- Added a how-to guide to add a variation to a block. @sneridagh [#613](https://github.com/plone/aurora/issues/613)
- Added a guide on how to arrange the block chooser: its sections, their order, and the order of the blocks. @sneridagh 
- Documented block themes for every block in "Configure style fields", "Style blocks in a theme", "Configure accordion blocks", "Configure grid blocks" and the theme tokens reference, and what to check when you move block themes from Volto in "Plone Aurora vs Plone Volto: key differences". @sneridagh 
- Documented the `singleBlock` option of the grid and of block containers. @sneridagh 
- Documented the classnames and tokens of the placeholders of the empty listing, maps, teaser and video blocks. @sneridagh 

## 1.0.0-alpha.38 (2026-12-10)

### Documentation

- Added the how-to guide "Replace the forms of a content type", with an add form that fetches a video's metadata before it opens, and documented how the add and edit forms differ from Volto. @ericof [#569](https://github.com/plone/aurora/issues/569)
- Added the how-to guide "Configure a content type with one call", the reference of `config.setContentType` in the configuration registry, and links to them from the guides on initial blocks and icons. @ericof [#591](https://github.com/plone/aurora/issues/591)

## 1.0.0-alpha.37 (2026-12-10)

### Breaking

- Serve `/robots.txt` and the XML sitemaps from the REST API, as Volto does, instead of the backend's `robots.txt` and `sitemap.xml.gz` views, so that they work with Nick too. `/robots.txt` comes from the "robots.txt" setting of the Site control panel in `@site`, and the sitemaps from `@search`. The sitemaps are now `/sitemap1.xml.gz`, `/sitemap2.xml.gz`… instead of `/sitemap.xml.gz?page=N`, `/sitemap.xml` serves the index too, and "Expose sitemap.xml.gz" no longer turns the sitemaps off. @sneridagh 

## 1.0.0-alpha.36 (2026-12-09)

### Internal

- Removed the `volto` and `volto-slate` reference packages from the repository, and their traces in the workspace, lint, docs and catalog build configuration. @sneridagh 

## 1.0.0-alpha.35 (2026-12-06)

### Feature

- The pnpm hook of `@plone/aurora` now overrides the `@plone/*` packages of its catalog, within their major version, so a project gets one copy of each, even with an add-on that was published with exact versions of them. It needs pnpm 12, and an `overrides` entry of the project for one of these packages wins. @sneridagh 

### Internal

- Split the README link check: pull requests now only check links inside the repository, and external URLs are checked weekly and reported in an issue instead of failing unrelated builds. @sneridagh 

## 1.0.0-alpha.34 (2026-12-06)

### Feature

- Moved the server-side loading of the listing blocks' results from the app configuration to `@plone/blocks`, which registers it in its server configuration, and kept the id of the blocks migrated from Volto. @nileshgulia1 

### Documentation

- Documented `--quanta-icon-display`, which changes the display of the icons of `@plone/icons`. @sneridagh [#532](https://github.com/plone/aurora/issues/532)
- Added the how-to guide "Set the initial blocks of a content type", and documented how Plone Aurora chooses the initial document, and how it differs from Volto. @ericof [#560](https://github.com/plone/aurora/issues/560)
- Added "Configure accordion blocks", on the accordion's options, styling, and use in editors outside Aurora, and the accordion's parts and tokens to "Style blocks in a theme". @Humanaice 
- Added "Configure grid blocks", on the grid's options, layouts, the context of inner blocks, and use outside Aurora; the grid's parts and tokens in "Style blocks in a theme"; and containers in "Editor slash menus". @Humanaice 
- Documented block containers: how the container model works, and how to create a container block from an add-on. @sneridagh 
- Documented how a theme on top of Agave declares its skins in `config.settings.skins`, and how the skin tuner lists them. @Humanaice 
- Documented style fields on native Plate blocks in "Configure style fields". @Humanaice 
- Updated "Configure accordion blocks" for the shared block settings of `@plone/plate`. @Humanaice 

## 1.0.0-alpha.33 (2026-12-04)

### Feature

- Added a migration that converts the `codeBlock` blocks of the Volto add-on `@plonegovbr/volto-code-block` to Plate code blocks. @sneridagh 

### Bugfix

- Migrated Volto inline code to the Plate `code` mark when a page converts its Volto blocks, with the `somersaultMigrationLegacyCode` utility. @sneridagh 

### Documentation

- Documented the `belowTitle` slot in the slots guide. @sneridagh 

## 1.0.0-alpha.32 (2026-12-03)

### Bugfix

- Declare the dependencies on the other `@plone/*` packages as caret ranges (`workspace:^`), not exact versions: a project that installs a newer release of one of them no longer gets two copies of it, such as two configuration registries of `@plone/registry`. @sneridagh 

## 1.0.0-alpha.31 (2026-12-03)

### Feature

- Added the `/site.webmanifest` route, the web app manifest, with the site title as its name and the site's default language. A `site.webmanifest` file in the `public` folder of an add-on or of the app replaces it. @sneridagh 

### Bugfix

- Fixed listing blocks saved by Volto: the root loader now fills the listings that the page renders, in the Plate `main` region, searches in the context of the page with the sort order, batch size, limit and depth of the block, and a failed search no longer breaks the page. @sneridagh 

### Internal

- Removed `tailwind-variants` of `@plone/icons` from the pre-bundled dependencies, and documented that `@plone/icons` needs no Tailwind and no stylesheet. @sneridagh 
- Renamed `@plone/theming-demo` to `@plone/skin-tuner`, and its build variable `PLONE_THEMING_DEMO` to `PLONE_SKIN_TUNER`. The how-to is now "Add the skin tuner to a demo site". @sneridagh 
- The acceptance workflow tests `@plone/xmas-theme`, a theme with three skins on top of Agave, from its own repository, plone/xmas-theme: it builds the theme with the packages of the Aurora checkout, and runs the theme's acceptance tests. The app no longer depends on the theme, and `PLONE_XMAS_THEME` is gone. @Humanaice @sneridagh 

## 1.0.0-alpha.30 (2026-12-01)

### Feature

- Served `/robots.txt` and the XML sitemaps (`/sitemap.xml.gz`, `/sitemap.xml.gz?page=N` and `/sitemap-index.xml`) from the Plone backend, with the public URLs, as Volto does. Set `PLONE_ROBOTSTXT` to override `robots.txt`. @sneridagh [#475](https://github.com/plone/aurora/issues/475)

### Documentation

- Documented `/robots.txt`, the XML sitemaps and the `PLONE_ROBOTSTXT` environment variable in the deployment guide. @sneridagh [#475](https://github.com/plone/aurora/issues/475)

## 1.0.0-alpha.29 (2026-12-01)

### Feature

- The server build gets a stub of `juice`, which the Plate editor uses to paste from Word in the browser, so it no longer includes cheerio, undici and the Node.js modules they need. @sneridagh 
- The server build gets a stub of `raf`, which the Plate editor uses to scroll while dragging blocks, so it starts on runtimes without Node.js, such as Cloudflare Workers. @sneridagh 
- The server build includes the translations of the add-ons, and the server entry renders to a web `ReadableStream`, so a Plone Aurora app runs in the Node.js functions of platforms such as Vercel and Netlify. @sneridagh 

### Internal

- Denied the agent skills of the TanStack devtools packages, so `pnpm install` no longer asks to approve them. @sneridagh 
- Generated the Cookieplone project of the CI job from the default branch of cookieplone-templates again, which now has the thin app. @sneridagh 

### Documentation

- Documented deploying a Plone Aurora app to Vercel and similar platforms. @sneridagh 
- Documented how to run an app on runtimes without Node.js, such as Cloudflare Workers or Vercel's Edge runtime, the rules that keep the server build working there, and what to do when `pnpm check:edge` fails. @sneridagh 

## 1.0.0-alpha.28 (2026-12-01)

### Breaking

- Turned `@plone/aurora` into the Plone Aurora framework, in `packages/aurora`, with `@plone/aurora/vite` (`PloneAuroraVitePlugin()`, the Vite plugins and configuration of an app) and `@plone/aurora/registry.config` (the official add-ons). The app that develops Plone Aurora is now the private `@plone/aurora-dev`. Add-on repositories that run the core app have to use the new name. @sneridagh 

### Feature

- Added `@plone/aurora/preset`, with `ploneAurora()`, the React Router preset of an app: it generates the Plone registry files, including the add-ons' routes, before React Router evaluates `routes.ts`, so `react-router dev`, `build` and `typegen` no longer need `init-loaders` first. @sneridagh 
- Added the pnpm catalog of Plone Aurora to `@plone/aurora`: a project that adds `@plone/aurora` to the `configDependencies` of its `pnpm-workspace.yaml` gets the versions of the `@plone/*` packages, React, React Router and the tools that go with the release, from `catalog:`. @sneridagh 
- Changed the app to take its request contexts and `getPloneClientClass` from `@plone/react-router`, to set the negotiated locale in `ploneLocaleContext`, and to check its root loader data against `RootLoaderData`. The old exports of `app/middleware.server` remain for add-ons that still import them. @sneridagh 
- Made `@plone/aurora` depend on the official add-ons and the libraries they need, so an app depends on `@plone/aurora` only, besides React, React Router and its build tools. Added `getAddonRoutesConfig` to `@plone/aurora/routes`. `PloneAuroraVitePlugin()` now bundles every `@plone/*` package into the server build, and resolves the `optimizeDeps` entries that the app lacks through `@plone/aurora`. @sneridagh 
- Moved the runtime of the app into `@plone/aurora`: the root route (`@plone/aurora/app/root` and `@plone/aurora/app/root.server`), the entries, the middleware, the i18n setup, the configuration, the routes (`@plone/aurora/routes`), and the production server (`@plone/aurora/server`, and the `plone-aurora-serve` command). The app's files re-export them, and its unit tests are now the package's. @sneridagh 

### Internal

- Enabled the `@plone/contents` TypeScript check in CI. @sneridagh [#454](https://github.com/plone/aurora/issues/454)
- Added a lint rule that forbids importing `@plone/aurora` from the packages. @sneridagh 
- Added a lint rule that requires every import to be declared in the `package.json` of its package, and a CI job that checks the packed packages with `publint`. @sneridagh 
- Built the CSS of `@plone/controlpanels` in `make build-deps` and `pnpm build:deps`, so it needs no manual step. @sneridagh 
- Changed the app to import its add-on loaders from `@plone/registry/addons-loader` and `@plone/registry/addons-loader-server`, and its add-on routes through `getAddonRoutesConfig()`, instead of importing its `.plone` folder. @sneridagh 
- Moved the versions of the lint tools of `@plone/tooling` to the root `catalog.json`, so the catalog of `@plone/aurora` has them. @sneridagh 
- Reduced `apps/aurora` to the thin app, which depends on `@plone/aurora` only, and added `pnpm check:thin-app` and a CI job that build and serve it outside the workspace, with the packed packages. The changelog check of `@plone/aurora` now looks in `packages/aurora`. @sneridagh 
- The Cookieplone CI job installs the packed packages of the branch into the generated add-on, and builds and serves it with `check-thin-app.js --project`. @sneridagh 

### Documentation

- Added the "Deploy a Plone Aurora app" how-to guide, and the upgrade steps for projects that checked out the Plone Aurora core. @sneridagh 
- Added the upgrade steps to build `@plone/devtools` in the `build-deps` of projects and add-ons. @sneridagh 
- Documented developing an add-on or project against an unreleased Plone Aurora, with the core overlay of the Cookieplone templates. @sneridagh 
- Documented how the registry finds the Tailwind sources of add-ons and their dependencies, and what add-ons, libraries and projects declare for it. @sneridagh 
- Documented in the upgrade guide how add-ons replace their imports from the app. @sneridagh 
- Documented in the upgrade guide that `getAddonRoutesConfig` moved to `@plone/react-router/routes`. @sneridagh 
- Documented that `*.svg?react` components need no type declaration in add-ons, and how to upgrade code that passes them `<svg>` props. @sneridagh 
- Documented that the add-on loaders are in the app's `.plone` folder, and how the app imports them. @sneridagh 
- Documented the `@plone/aurora` framework and the `@plone/aurora-dev` app in the upgrade guide, the release guide and the contributor docs. @sneridagh 
- Documented the `plone/aurora-builder` and `plone/aurora-prod-config` images that the `Dockerfile` of a Cookieplone project builds on, and `minimumReleaseAgeExclude` for the `@plone/*` packages. @sneridagh 
- Documented the dependencies of an app in the upgrade guide, and fixed the linting guide, which ran the commands from `apps/aurora`. @sneridagh 
- Documented where the request middleware, the editor migrations, and the app's entries now live in `@plone/aurora`, and how an app re-exports them. @sneridagh 
- Listed `@plone/devtools`, `@plone/icons` and `@plone/quanta` in the release order of the release guide. @sneridagh 
- Projects get their versions from the catalog of `@plone/aurora`, a pnpm config dependency, instead of a `catalog` of their own. @sneridagh 
- Updated the documentation to import the request contexts from `@plone/react-router/context` and to type the root loader data with `RootLoaderData`. @sneridagh 
- Updated the frontend add-on anatomy for the thin app that the Cookieplone templates generate: it installs `@plone/aurora` from npm, without a `core` checkout. @sneridagh 

## 1.0.0-alpha.27 (2026-11-25)

### Feature

- Added the Plone devtools (`@plone/devtools`) to the development server. Set `PLONE_DEVTOOLS=false` to turn them off; production builds never include them. @sneridagh [#381](https://github.com/plone/aurora/issues/381)

## 1.0.0-alpha.26 (2026-11-22)

### Documentation

- Documented the Quanta tabs: the `segmented` look of `TabList` and the swipeable `TabPanelCarousel`. @sneridagh 

## 1.0.0-alpha.25 (2026-11-21)

### Feature

- Aurora registers `@plone/controlpanels` as an add-on, so its translations load. @sneridagh 

### Documentation

- Documented the new `@plone/controlpanels` package in the package overview and the release order. @sneridagh [#269](https://github.com/plone/aurora/issues/269)
- Added the conceptual guide "Packages for Volto and Plone Aurora", on how `@plone/plate` and `@plone/controlpanels` run in both apps: no framework imports, a provider and a driver, translations, styles, building and the registry as a peer dependency. @sneridagh 

## 1.0.0-alpha.24 (2026-11-18)

### Breaking

- The page body is now stored in the `main` region of `blocks`, with `"@type": "plate"`, instead of the `__somersault__` block. Content with the old block is renamed when it is read, through the new `contentMigration` utility type, and keeps the new shape once it is saved. The backend must run Plone 6.2 with `plone.restapi` 10.3.0 or later before deploying this version, so that `plate` regions are indexed, checked for link integrity, and get `resolveuid` links. It also needs `plone.volto` 6.2.1 or later with the `plone.volto:aurora` profile applied, so that the Personal tools menu gets the links of Plone Aurora instead of those of the Volto toolbar. With a Nick backend, upgrade to Nick 3.1.0 or later first, which reads the `main` region. See the upgrade guide. @sneridagh [#379](https://github.com/plone/aurora/issues/379)

### Internal

- Allowed up to 10 different pixels in the visual regression screenshots in CI, so anti-aliasing noise no longer fails the nightly run. @sneridagh 

### Documentation

- Say Plate.js blocks instead of Plate-native blocks in the docs. @silviubogan [#231](https://github.com/plone/aurora/issues/231)
- Updated the control panel and toolbar how-to guides for the `/@@controlpanel` path. @sneridagh [#429](https://github.com/plone/aurora/issues/429)
- Document the Nick 3.1.0 requirement, and remove the Volto versions, Python support and branch policy from the version policy and the system requirements. @sneridagh 
- Documented the `personal_tools` and `more_menu` actions for the Personal tools and More toolbar menus. @sneridagh 
- Documented the document model of the `@blocks-schema` endpoint, the `document_model` frontmatter of element docs and of the document model docs, and the `type` query parameter. @sneridagh 

## 1.0.0-alpha.23 (2026-11-06)

### Internal

- Added `usehooks-ts`, a new dependency of `@plone/quanta`, to the Vite `optimizeDeps` list. @sneridagh 
- Installed `plone.restapi` 10.2.0 in the development and acceptance backends, through `KGS` in `variables.mk`, which the acceptance backend now installs too. @sneridagh 
- Load the private `@plone/test-addon` add-on when the `PLONE_TEST_ADDON` environment variable is set, as the acceptance `make` targets do. It registers blocks and fields that only the acceptance and visual regression tests use. @sneridagh 

### Documentation

- Added the how-to guide "Add a control panel": the backend parts, the icon and description on the site setup page, hiding a control panel, and replacing its form with a page of your own. @sneridagh 

## 1.0.0-alpha.22 (2026-10-30)

### Breaking

- `REACT_ROUTER_ALLOWED_ACTION_ORIGINS` is now read when the production server starts, not when building. Set it in the environment of the running server. @sneridagh 

### Bugfix

- Fixed the interface language staying English when the project supports more languages: the i18next middleware and the client now read `config.settings.supportedLanguages` after the configuration is applied, and the client starts in the language the server detected. `app/i18n` now exports `getI18nOptions()` instead of a default options object. @sneridagh [#354](https://github.com/plone/aurora/issues/354)
- Run the production server (`pnpm start:prod`) with an Aurora server that trusts the `X-Forwarded-*` headers of proxies on private networks, instead of `react-router-serve`. Behind a proxy that terminates TLS, React Router saw the request as `http` while the browser sends an `https` origin, so every action, login included, failed with a 400. It now works for every host the site is served on, without configuration. Set `TRUST_PROXY` to change which proxies are trusted. @sneridagh 

## 1.0.0-alpha.21 (2026-10-30)

### Feature

- The hosts allowed as action origins can be set from the environment when building (`REACT_ROUTER_ALLOWED_ACTION_ORIGINS`, comma separated, with `*`/`**` wildcards). Behind a proxy that terminates TLS, React Router sees the request as `http` while the browser sends an `https` origin, so every action, login included, failed with a 400. @sneridagh 

## 1.0.0-alpha.20 (2026-10-29)

### Feature

- A visitor who is not signed in and opens private content is sent to the login page with the page as `return_url`, as in Volto, instead of a bare 401 page. An expired sign-in does the same and clears the cookie. Signed-in users without permission still see the 401 page. @mpalomaki 
- Added `config.settings.apiExpanders`, so add-ons can add expandable components to the main content request, optionally for signed-in users only. @sneridagh 
- Added the `clientEndpoints` utility type, so add-ons can add custom endpoint methods to the request Plone client. @sneridagh 
- Added the `contentResource` utility type and its middleware, which answers resources below a content path, like `/<path>/@blocks-schema`. @sneridagh 
- On a multilingual site a request for the site root is redirected to the default language root — a full load and a client-side navigation alike — as Plone's language switcher view and Volto's `MultilingualRedirector` do. The root stays reachable through its contents view. @mpalomaki 
- The build directory can be set from the environment (`REACT_ROUTER_BUILD_DIR`), so a deployment can build aside into a versioned directory and swap a symlink rather than overwrite the directory the running server serves — `react-router build` removes its build directory first. The default `build` is unchanged. @mpalomaki 
- The content request expands the page's `translations` by default, for the LanguageSwitcher. A site without `plone.app.multilingual` ignores it. @sneridagh 
- The root middleware no longer loads the Plone content, site and user for resource routes, whose path has a segment that starts with a single `@` (`@search`, `@@contents/@delete`), nor for the `/ok` health check, which saves three backend requests per call. The `reset-fetcher` route is renamed to `@reset-fetcher`. @sneridagh 

### Bugfix

- Apply the server configuration once per process instead of on every request, which made `config.routes` and the slot components grow without bound. @sneridagh 
- Serve user portraits to browser image requests and persist the preferred interface language. @sneridagh 

### Internal

- Pre-bundled `jotai/vanilla` for `@plone/helpers`, which its form layer imports. @sneridagh 
- Removed the `@plone/components > react-aria-components/DropZone` Vite pre-bundling entry, since `@plone/components` no longer has a `DropZone`. @pnicolli 
- Updated React Aria Components to 1.22, and moved all React Aria packages and `tailwindcss-react-aria-components` into the pnpm catalog. @sneridagh 
- Upgraded pnpm to 12, and enabled `autoDedupe` and `minimumReleaseAgeExcludePrune`. @sneridagh 
- Upgraded to Node.js 26 in CI, and to React Router 8.5.0 and React 19.3. @sneridagh 

### Documentation

- Added the "Form fields, controls, widgets, and adapters" conceptual guide, with a diagram, worked examples and a glossary. @sneridagh [#97](https://github.com/plone/aurora/issues/97)
- Solved a few Vale issues, by replacing failing regular expressions with functional ones, and corrected spelling of "Sass" in narrative docs. @silviubogan [#297](https://github.com/plone/aurora/issues/297)
- Added Node.js 26 to the supported Node.js versions. @sneridagh 
- Added a "Forms and widgets" section to the upgrade guide: the widget contract, the new form engine, validators, and the renamed Quanta pickers. @sneridagh 
- Added the "Add custom endpoints to the Plone client" how-to guide. @sneridagh 
- Added the "Add expanders to the content request" how-to guide. @sneridagh 
- Added the "Core widgets" reference: what each widget is registered for, the value it reads and writes, and its widget options, such as the image widget's `extraFields`. @sneridagh 
- Added the "Validate form fields" how-to: default validators, registering validators by format, type, widget, behavior or block, overriding them, writing them, translating their messages, and invariants. Updated the block schema side effects how-to to the current block settings form. @sneridagh 
- Added the Quanta components reference, with how each component relates to React Aria's Tailwind starter. @sneridagh 
- Added the upgrade guide entry for the Quanta `Sheet`. @sneridagh 
- Added the upgrade guide entry for the Quanta palette removed from `@plone/components`' basic CSS. @pnicolli 
- Added the upgrade guide entry for the components removed from `@plone/components`, and linked the `@plone/icons` Storybook. @pnicolli 
- Added the upgrade guide for Quanta's `MultiSelect`. @sneridagh 
- Added the upgrade guide for the Quanta collections. @sneridagh 
- Added the upgrade guide for the Quanta fields, which follow React Aria's Tailwind starter. @sneridagh 
- Added the upgrade guide for the Quanta navigation components. @sneridagh 
- Documented form validation and how to register validators. @sneridagh 
- Documented how to add Plate plugins from an add-on. @sneridagh 
- Documented how to write block docs, the `@blocks-schema` endpoint, and how to answer a resource below a content path with a `contentResource` utility. @sneridagh 
- Documented how widgets read the form and where it is, and the widget context upgrade step. @sneridagh 
- Documented testing widgets against the contract, and the compile-time check of registered widgets. @sneridagh 
- Documented the new core widgets, the choices widget in the widget lookup order, and the file and image fields in the upgrade guide. @sneridagh 
- Documented the route naming convention, `@@` for views and a single `@` for resource routes, and that the root middleware does not load the content for resource routes. @sneridagh 
- Updated the metadata text binding reference for the form context. @sneridagh 

## 1.0.0-alpha.19 (2026-10-06)

### Documentation

- Documented the content styles loader, its authoring rules, and how to override block styles from an add-on. @sneridagh [#199](https://github.com/plone/aurora/issues/199)
- Documented the block content classname contract for themers. @sneridagh [#200](https://github.com/plone/aurora/issues/200)
- Added the block content CSS changes of plone/aurora#199 and plone/aurora#200 to the upgrade guide. @sneridagh 
- Added the how-to guide "Style blocks in a theme", with every block's parts and tokens, and fixed the content styles examples in the add-on styles loader and block anatomy docs. @sneridagh 

## 1.0.0-alpha.18 (2026-10-06)

### Internal

- Update to latest @plone/plate @sneridagh [#update](https://github.com/plone/aurora/issues/update)

## 1.0.0-alpha.17 (2026-10-06)

### Internal

- Upgrade to use latest @plone/plate. @sneridagh 

## 1.0.0-alpha.16 (2026-10-03)

### Bugfix

- Fixed the server not loading the translations, which made it render raw message keys and React replace the whole server-rendered page on hydration. @sneridagh 

### Internal

- Added nightly Playwright visual regression tests for native blocks and editor overlays, with baselines stored in the `plone/aurora-visual-regression` repository and a protected workflow to update the screenshots. @sneridagh 
- Cached the Playwright browsers in CI, and stopped installing their system dependencies with apt, which was sometimes very slow. @sneridagh 
- Import icons from `@plone/icons`. Depend on `@plone/quanta` and pre-bundle its dependencies. @pnicolli 
- Sped up CI: superseded runs on branches and pull requests are cancelled, the format and style checks skip building the packages, and the `@plone/client` unit tests no longer install Playwright. @sneridagh 
- Split the Playwright acceptance tests in CI across 3 shards, and merge their reports into a single HTML report. @sneridagh 
- The `release` scripts of all the packages now take the GitHub token from `gh auth token` when `GITHUB_TOKEN` is not set. @sneridagh 
- The release configuration of all the packages now runs `towncrier` with `uvx` instead of `pipx`. @sneridagh 
- Updated `actions/checkout` to v7 and `JarvusInnovations/background-action` to v2 in the visual regression workflows. @sneridagh 

### Documentation

- Added the "How to make a Plone Aurora release" documentation page, with the release requirements and the `prereleaser` workflow. @sneridagh 
- Documented how to upgrade existing add-ons for the split of `@plone/components` into `@plone/quanta` and `@plone/icons`. @sneridagh 
- Documented the visual regression tests: how to run them, review a failure and update the baseline screenshots, and how maintainers set up the GitHub infrastructure. @sneridagh 

## 1.0.0-alpha.15 (2026-10-01)

### Internal

- Update to the latest @plone/plate and @plone/cmsui @sneridagh 

## 1.0.0-alpha.14 (2026-09-30)

### Internal

- Use latest @plone/plate @sneridagh 

## 1.0.0-alpha.13 (2026-09-30)

### Internal

- Use new @plone/plate release. @sneridagh 

## 1.0.0-alpha.12 (2026-09-29)

### Internal

- Use updated @plone/plate. @sneridagh 

## 1.0.0-alpha.11 (2026-09-29)

### Feature

- Registered a somersault migration that converts legacy flat blockquotes from volto-slate content into blockquote containers. @sneridagh 

### Internal

- Updated the pull request template to refer to Aurora instead of Volto. @stevepiercy 

### Documentation

- Added testing documentation. @pnicolli 

## 1.0.0-alpha.10 (2026-09-21)

### Internal

- Replaced `__dirname` with `import.meta.dirname` and added the `.js` extension to the `./.plone/vite.loader` import in `vite.config.ts` to silence the Vite native config loader deprecation warnings. @sneridagh 
- Replaced remaining `Seven`/`volto` references with `Plone Aurora`/`aurora` across repository docs, Makefile, and CI configuration. @sneridagh 
- Update to support Plone 6.2.2. @sneridagh 

### Documentation

- Expanded the "Create a package" and "Create a project" get-started guides to explain what a frontend add-on and a full project are, when to choose one over the other, and why an add-on's backend can only run a vanilla Plone Docker image. Also added the missing `create-project` link under "Integrators" in the docs index. @sneridagh 

## 1.0.0-alpha.9 (2026-09-16)

### Documentation

- Update the root-loader how-to and the Prisma tutorial so `rootLoaderData` utilities return the `{ status, data }` envelope that the root loader unwraps and merges. @sneridagh [#169](https://github.com/plone/volto/issues/169)

## 1.0.0-alpha.8 (2026-09-14)

### Breaking

- The fixed wiring up the `rootLoaderData` utility envelope in the root loader provokes a breaking change for all `rootLoaderData` utilities so they must return a `{ status, data }` envelope (matching the PloneClient response shape), but the root loader spread the whole envelope onto the root loader data instead of merging each utility's `data`. It now merges `data`, so utilities that namespace their payload (for example `{ status, data: { likes: {...} } }`) are exposed correctly. @sneridagh

### Bugfix

- Wire up the `rootLoaderData` utility envelope in the root loader. Utilities return a `{ status, data }` envelope (matching the PloneClient response shape), but the root loader spread the whole envelope onto the root loader data instead of merging each utility's `data`. It now merges `data`, so utilities that namespace their payload (for example `{ status, data: { likes: {...} } }`) are exposed correctly. Acting on `status` is left for a follow-up. @sneridagh

## 1.0.0-alpha.7 (2026-09-05)

### Internal

- Re-release for adjust tag in repo and in npm automatically during the alpha phase. @sneridagh

## 1.0.0-alpha.6 (2026-09-05)

### Internal

- Re-release for update the README in npm. @sneridagh

## 1.0.0-alpha.5 (2026-09-05)

### Breaking

- Refactored the `Content` type to properly match the basic Plone types and allow TypeScript to narrow this type automatically. @pnicolli
- Renamed the Seven app package and import alias to `@plone/aurora`. @sneridagh

### Feature

- Added `isAuthenticated` boolean to root loader data. @arybakov05 [#6710](https://github.com/plone/volto/issues/6710)
- Added a middleware to handle Link Content Type View redirecting users that don't have Edit permissions. @pnicolli
- Added recurrence widget. @sabrina-bongiovanni
- Handled redirect responses from the backend when fetching content objects. @pnicolli
- Registered Aurora native blocks are now migrated into the Somersault field as `type: 'ploneBlock'` nodes with migrated `blockWidth` defaults so they can be rendered by the new editor pipeline later. @sneridagh
- Registered the new `@plone/contents` add-on in the Seven app. @pnicolli @giuliaghisini @sneridagh

### Bugfix

- Fixed the dev server due to stale react-i18next imports. @sneridagh
- Gracefully clear stale `auth_seven` cookies and retry public page and asset requests anonymously instead of surfacing a `401` error boundary. @sneridagh

### Internal

- Add the missing `@babel/core` dev dependency and ignore the local `var/` runtime directory for app development. @sneridagh
- Added `optimizeDeps.include` entries for non-addon workspace packages and app-level deps to reduce lazy dependency discovery reloads on dev server startup. @arybakov05
- Excluded `i18next-fs-backend` and `remix-i18next/server` from the client `optimizeDeps` bundle — they were still being picked up by Vite's client-side dependency scanner despite only being declared in `ssr.optimizeDeps.include`. @sneridagh
- Unify Makefile files across the packages. @ionlizarazu
- Update the Babel Vite plugin configuration for Vite 8 dependency optimization and apply the React Compiler transform to TypeScript modules outside dependencies. @sneridagh
- Updated development, CI, and documentation tooling to use pnpm 11.20.0 reproducibly through Corepack. @sneridagh
- Upgraded React Router to v8 and migrated `remix-i18next` to its v8 middleware-based API (`createI18nextMiddleware`), replacing the removed `RemixI18Next` class and its subpath exports. @sneridagh

### Documentation

- Search and replace seven->aurora. @sneridagh

## 1.0.0-alpha.4 (2026-05-13)

## 1.0.0-alpha.3 (2026-05-07)

### Internal

- Added AGENTS.md file. @pnicolli
- Aligned the Seven app TypeScript configuration and root loader typing with the monorepo-wide typecheck cleanup.

## 1.0.0-alpha.2 (2026-04-16)

### Breaking

- Removed Cypress support.
  Added Playwright support. Move all existing Cypress tests to Playwright. @sneridagh [#7827](https://github.com/plone/volto/issues/7827)

### Feature

- Listing block @ebrehault [#7603](https://github.com/plone/volto/issues/7603)
- Somersault editor support. @sneridagh [#7921](https://github.com/plone/volto/issues/7921)
- Create video block view @tedw87 [#8004](https://github.com/plone/volto/issues/8004)
- Refactored runtime migrations to match the somersault editor, reorganize server config files. Fixed tests. @sneridagh [#8021](https://github.com/plone/volto/issues/8021)
- Added runtime migration for default blockWidths. @sneridagh [#8071](https://github.com/plone/volto/issues/8071)
- Update to Vite 8 and RR7 7.14.0. @sneridagh [#8106](https://github.com/plone/volto/issues/8106)
- Moved the initialize client to the middleware from the config. @sneridagh [#8108](https://github.com/plone/volto/issues/8108)
- Added user data in the context for authenticated users @pnicolli
- Apply add-on-provided Vite extension loaders in the Seven app configuration so installed add-ons can extend the app build setup. @sneridagh
- Moved basic data fetching to a middleware to allow all loaders and actions to use it @pnicolli

### Bugfix

- Added safeguard when checking for a contents blocks data @arybakov05 [#8001](https://github.com/plone/volto/issues/8001)
- Fixed SOMERSAULT_KEY constant, it is centralized now. @sneridagh [#8078](https://github.com/plone/volto/issues/8078)
- Added auth token to the requests in the root loader @pnicolli

### Internal

- Upgraded to use RR 7.12.0. @sneridagh [#7787](https://github.com/plone/volto/issues/7787)
- Adapt Seven middleware to the updated `@plone/client` user lookup argument names. @sneridagh
- Updated app test and eslint config. @pnicolli
- Use Plone 6.2.0rc1 for development. @davisagli

## 1.0.0-alpha.1 (2025-12-23)

### Feature

- Server side add-on configuration. @sneridagh [#7443](https://github.com/plone/volto/issues/7443)
- Added loading of rootLoaderData utilities in the root route. @sneridagh [#7449](https://github.com/plone/volto/issues/7449)
- Improve `rootLoaderData` utility call. @sneridagh [#7455](https://github.com/plone/volto/issues/7455)
- Cypress tests for @@edit view. @sneridagh [#7650](https://github.com/plone/volto/issues/7650)
- Rename plugin to CypressPlugin. Removed support for using registry based `useBlocksAPI`, using the embedded editor instead. Removed dependency on `@platejs/playwright`. Added Cypress Plate helpers and documentation. @sneridagh [#7668](https://github.com/plone/volto/issues/7668)

### Bugfix

- Fixed locales load on production builds. @sneridagh [#7461](https://github.com/plone/volto/issues/7461)
- Fixed problem on how `routes.ts` loaded the add-ons config for routes, in case that there's more than one add-on in the setup. @sneridagh [#7580](https://github.com/plone/volto/issues/7580)
- Fixed root loader type. @pnicolli
- Fixed styles when the main theme is tailwind-based. @pnicolli

### Internal

- Make plate configure itself before blocks at the top. @sneridagh [#7393](https://github.com/plone/volto/issues/7393)
- Fixed unused vars linting rule. Fixed all code that violated this rule. @sneridagh [#7395](https://github.com/plone/volto/issues/7395)
- Fixed make install in case that `.vscode/extensions.json` is not created yet. @sneridagh [#7495](https://github.com/plone/volto/issues/7495)
- Include other *.md files in the repo root for link checking, fix redirecting links, and remove non-responsive server. @stevepiercy [#7712](https://github.com/plone/volto/issues/7712)
- Adjusted `pnpmfile.cjs` to be more resilient. @sneridagh
- Change the way ESlint detects add-ons for applying the JSX runtime rules. @sneridagh
- Fixed cookieplone test now that the Seven template has been merged there. @pnicolli
- Updated versions of libraries. @sneridagh
- Use a single folder for autogenerated files. @pnicolli

### Documentation

- Added document for explaining the differences between Seven and Volto. @sneridagh [#7463.1](https://github.com/plone/volto/issues/7463.1)
- Added document for explaining what's new in React 19. @sneridagh [#7463.2](https://github.com/plone/volto/issues/7463.2)
- Added i18n documentation. @pnicolli [#7410](https://github.com/plone/volto/issues/7410)
- Rename main.css -> publicui.css for placing the publicui CSS in add-ons. @sneridagh [#7426](https://github.com/plone/volto/issues/7426)
- Added tutorial for external Prisma database support for a Seven add-on. @sneridagh [#7447](https://github.com/plone/volto/issues/7447)
- Added documentation on how to fetch additional data in the root loader. @sneridagh [#7455](https://github.com/plone/volto/issues/7455)
- Added `@plone/components` Quanta icon system documentation. @sneridagh [#7492](https://github.com/plone/volto/issues/7492)
- Document Cypress and Plate integration. @sneridagh [#7650](https://github.com/plone/volto/issues/7650)
- Added documentation of how to add Tailwind CSS support to your add-on. @sneridagh
- Added monorepo anatomy documentation. @sneridagh
- Fixed imports in Icon system how-to guide. @sneridagh

## 1.0.0-alpha.0 (2025-09-29)

### Feature

- Initial push of the package holding the Plone 7 codebase. @sneridagh [#6599](https://github.com/plone/volto/issues/6599)
- Do not use the dotted notation for registry generated files. @sneridagh [#6630](https://github.com/plone/volto/issues/6630)
- Simplify the data fetching, do not expose the API server to the client.
  Use the addons style loader. @sneridagh [#6636](https://github.com/plone/volto/issues/6636)
- Added sitemap route. @ksuess [#6695](https://github.com/plone/volto/issues/6695)
- Add @plone/components Vite SVGR plugin proxy. @sneridagh [#6779](https://github.com/plone/volto/issues/6779)
- Fix some READMEs and release-it setup. @sneridagh [#6797](https://github.com/plone/volto/issues/6797)
- Added i18n support for projects and add-ons @pnicolli [#6866](https://github.com/plone/volto/issues/6866)
- Upgraded react-router to version 7.4.0. @pnicolli [#6888](https://github.com/plone/volto/issues/6888)
- Moved public ui routes to a new add-on to allow for easier customization @pnicolli [#6896](https://github.com/plone/volto/issues/6896)
- Unified the `quanta` app into the `seven` app. @pnicolli [#6902](https://github.com/plone/volto/issues/6902)
- Images and files proxy middleware. @pnicolli @sneridagh [#6908](https://github.com/plone/volto/issues/6908)
- Modify Cypress tests to use a centralized configuration in `@plone/tooling`. @sneridagh [#6944](https://github.com/plone/volto/issues/6944)
- Added React Compiler RC2. @sneridagh [#7107](https://github.com/plone/volto/issues/7107)
- Added a new base route for resetting react router fecthers. @deodorhunter [#7201](https://github.com/plone/volto/issues/7201)
- Add-ons registry style loader support for `cmsui.css` stylesheet in add-ons. @sneridagh [#7221](https://github.com/plone/volto/issues/7221)
- Separated publicui and cmsui styles. @pnicolli [#7225](https://github.com/plone/volto/issues/7225)
- Added language switcher in Seven. @nileshgulia1 [#7352](https://github.com/plone/volto/issues/7352)

### Bugfix

- Fixed the upgrade to 7.2.0 problem introduced in remix-run/react-router#13078 @sneridagh [#6780](https://github.com/plone/volto/issues/6780)
- Fixed unified `flattenToAppURL` in main loader. @sneridagh [#6865](https://github.com/plone/volto/issues/6865)
- Fixed root loader error handling @pnicolli [#6901](https://github.com/plone/volto/issues/6901)
- Fixed 404 error in `/.well-known/appspecific/com.chrome.devtools.json` request. @sneridagh [#7327](https://github.com/plone/volto/issues/7327)
- Fix resource proxy to resources. Fix typings. @sneridagh [#7374](https://github.com/plone/volto/issues/7374)

### Internal

- Update Makefile. @davisagli [#6393](https://github.com/plone/volto/issues/6393)
- Update internal `peerDependencies` to include React 19.
  Update to latest RR7, and use React 19.
  Update TS version. @sneridagh [#6641](https://github.com/plone/volto/issues/6641)
- Test with Plone 6.1.0rc1. @sneridagh [#6682](https://github.com/plone/volto/issues/6682)
- Back to use `react` 18 for now, due to the incompatibilities with Volto `react` @sneridagh [#6728](https://github.com/plone/volto/issues/6728)
- Fix dev in Seven projects. @sneridagh [#6733](https://github.com/plone/volto/issues/6733)
- Move Seven to [its own branch](https://github.com/plone/volto/tree/7). @sneridagh [#6770](https://github.com/plone/volto/issues/6770)
- Adjust existing tests, disable API-first PoC tests, disable Volto related tests. @sneridagh [#6770](https://github.com/plone/volto/issues/6770)
- General packages cleanup, disable Volto related packages from the build. @sneridagh [#6770](https://github.com/plone/volto/issues/6770)
- Move Seven to `apps` folder. @sneridagh [#6770](https://github.com/plone/volto/issues/6770)
- Use ESlint 9. @sneridagh [#6775](https://github.com/plone/volto/issues/6775)
- Update `prettier` and `stylelint` to latest. @sneridagh [#6777](https://github.com/plone/volto/issues/6777)
- Use latest RR and RAC. @sneridagh [#6821](https://github.com/plone/volto/issues/6821)
- Use the new `@plone/client` refactored code. @sneridagh [#6898](https://github.com/plone/volto/issues/6898)
- Upgrade `tailwind-variants` version. @sneridagh [#6899](https://github.com/plone/volto/issues/6899)
- Set the full Seven app with CMSUI as the default app and the Public UI only as opt-in. @pnicolli [#6913](https://github.com/plone/volto/issues/6913)
- Added unit tests configuration and github workflow for Seven. @pnicolli [#6916](https://github.com/plone/volto/issues/6916)
- Improve CI actions. @sneridagh [#6922](https://github.com/plone/volto/issues/6922)
- Update to Plone 6.1.1 and cleanup of Makefile. @sneridagh [#6923](https://github.com/plone/volto/issues/6923)
- Added more root layout tests. @pnicolli [#6936](https://github.com/plone/volto/issues/6936)
- Update to React Router 7.6.0 which fixes
  https://github.com/remix-run/react-router/issues/13078
  @sneridagh [#7060](https://github.com/plone/volto/issues/7060)
- Load catalog versions from catalog.json @sneridagh [#7065](https://github.com/plone/volto/issues/7065)
- Update to pnpm 10.10.0 @sneridagh [#7065](https://github.com/plone/volto/issues/7065)
- Seven does not rely anymore in `@plone/providers`. @sneridagh [#7105](https://github.com/plone/volto/issues/7105)
- Rename `@plone/slots` to `@plone/layout`. @sneridagh [#7119](https://github.com/plone/volto/issues/7119)
- Use @plone/helpers. @giuliaghisini [#7133](https://github.com/plone/volto/issues/7133)
- Update to latest versions. @sneridagh [#7298](https://github.com/plone/volto/issues/7298)
- Added support for `@plone/plate` package. @sneridagh [#7346](https://github.com/plone/volto/issues/7346)
- Adjust peer dependencies and engine. @sneridagh
- Remove providers from the package builds. @sneridagh
- Remove the proxy from Vite config, since we no longer use it. @sneridagh
- Update to RR7.9.1. Middleware is stable now. @sneridagh

### Documentation

- Move docs from `source` to the `docs` root. @sneridagh [#6856](https://github.com/plone/volto/issues/6856)
- Add missing docs for release management. @sneridagh [#6951](https://github.com/plone/volto/issues/6951)
- Updated docs based on feedback provided in #7221. @pnicolli @stevepiercy [#7226](https://github.com/plone/volto/issues/7226)
- Copied and adapted some of the content from existing in `@plone/registry` docs that are fundamental for Seven. @sneridagh [#7360](https://github.com/plone/volto/issues/7360)
- Add conventions and decisions made during this year's sprints. @sneridagh [#7375](https://github.com/plone/volto/issues/7375)
- Added Shadowing documentation. @sneridagh
- Added documentation on how to create a route in Seven. @sneridagh
- Sync core development docs with main, amend `PACKAGES.md` to match Seven packages. @sneridagh

## 1.0.0 (unreleased)
