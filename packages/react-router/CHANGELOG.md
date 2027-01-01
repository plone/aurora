# @plone/providers Release Notes

<!-- Do *NOT* add new change log entries to this file.
     You should create a file in the news directory instead.
     For helpful instructions, please see:
     https://6.docs.plone.org/contributing/index.html#contributing-change-log-label
-->

<!-- towncrier release notes start -->

## 2.0.0-alpha.12 (2027-01-01)

### Breaking

- Replaced `ploneClearAuthCookieContext` with `ploneAuthRefusedContext`, which tells whether the backend refused the token of the request. The response no longer removes the cookie, since another tab may have got a newer token. @sneridagh [#657](https://github.com/plone/aurora/issues/657)
- Renamed the `auth_seven` cookie to `aurora_auth`, which now has the id of the session next to the token. Every user has to log in once more. To read the token, use `getAuthFromRequest`, and to log a user in, `setAuthOnResponse`. See the upgrade guide. @sneridagh [#657](https://github.com/plone/aurora/issues/657)

### Feature

- Added `getTokenExpiration`, `getTokenExpiresIn` and `hasOpenSession`, to know when a session ends, and `renewAuthOnResponse`, to renew it. `requireAuthCookie` takes the `context` too, to send a user whose token the backend refused to the login page. @sneridagh [#657](https://github.com/plone/aurora/issues/657)

## 2.0.0-alpha.11 (2026-12-03)

### Bugfix

- Declare the dependencies on the other `@plone/*` packages as caret ranges (`workspace:^`), not exact versions: a project that installs a newer release of one of them no longer gets two copies of it, such as two configuration registries of `@plone/registry`. @sneridagh 

## 2.0.0-alpha.10 (2026-12-01)

### Breaking

- Moved `getAddonRoutesConfig` to the new `@plone/react-router/routes` entry, and made `@react-router/dev` an optional peer dependency. The main entry no longer includes a copy of the route helpers of `@react-router/dev`, nor imports `node:path`. Import `getAddonRoutesConfig` from `@plone/react-router/routes` in your app's `routes.ts`. @sneridagh 

### Feature

- Added `@plone/react-router/context` with the request contexts (`ploneClientContext`, `ploneContentContext`, `ploneSiteContext`, `ploneUserContext`, `ploneClearAuthCookieContext`) and the new `ploneLocaleContext`, and moved `getPloneClientClass` here from the app, so add-ons can use them without importing the app. @sneridagh 
- Changed `getAddonRoutesConfig()` to read the routes and add-ons generated in the app's `.plone` folder when it's called without arguments. @sneridagh 

### Internal

- Changed the error of `getAddonRoutesConfig()` for missing generated files to suggest the `@plone/aurora` preset. @sneridagh 

## 2.0.0-alpha.9 (2026-11-25)

### Feature

- Routes registered by add-ons get a readable id that is the same on every machine, such as `@plone/cmsui/routes/edit`, instead of their absolute file path. `getAddonRoutesConfig` also warns when two routes match the same URL. @sneridagh [#386](https://github.com/plone/aurora/issues/386)

### Bugfix

- Fixed `getAddonRoutesConfig` resolving a file of `@plone/cmsui-extra` to the folder of `@plone/cmsui`, and changing the routes passed to it. @sneridagh [#386](https://github.com/plone/aurora/issues/386)

## 2.0.0-alpha.8 (2026-10-29)

### Bugfix

- Added `getReturnUrl(request, fallback)`: the request's `return_url` when it names a path on this site, the fallback otherwise. `redirectIfLoggedInLoader` sends an already-logged-in visitor there instead of always to the site root. @mpalomaki 

### Internal

- Removed the test, spec, and story `exclude` entries from `tsconfig.json` that never matched any file, documenting that `check:ts` type-checks them. @sneridagh 

## 2.0.0-alpha.7 (2026-10-03)

### Internal

- The `release` scripts now take the GitHub token from `gh auth token` when `GITHUB_TOKEN` is not set, and run `towncrier` with `uvx` instead of `pipx`. @sneridagh 

## 2.0.0-alpha.6 (2026-09-21)

### Internal

- Updated package repository metadata and towncrier issue links from `plone/volto` to `plone/aurora`. @sneridagh 

## 2.0.0-alpha.5 (2026-07-02)

### Internal

- Add shared auth cookie clearing helpers so Seven routes can centralize stale-cookie cleanup behavior. @sneridagh 
- Unify Makefile files across the packages. @ionlizarazu 

## 2.0.0-alpha.4 (2026-05-07)

### Internal

- Added AGENTS.md file. @pnicolli 
- Aligned React Router package-local formatting and typecheck scripts with the monorepo-wide package script cleanup. 

## 2.0.0-alpha.3 (2026-04-16)

### Feature

- Added options when setting cookies on response @pnicolli 

## 2.0.0-alpha.2 (2025-12-23)

### Internal

- Fixed unused vars linting rule. Fixed all code that violated this rule. @sneridagh [#7395](https://github.com/plone/volto/issues/7395)

## 2.0.0-alpha.1 (2025-09-29)

### Internal

- Moved auth helpers to the react-router package. @pnicolli [#7134](https://github.com/plone/volto/issues/7134)
- Update to latest versions. @sneridagh [#7298](https://github.com/plone/volto/issues/7298)

## 2.0.0-alpha.0 (2025-05-24)

### Feature

- Support for prefix routes in `getAddonRoutesConfig`. @sneridagh [#6796](https://github.com/plone/volto/issues/6796)
- Added console warning when cookie secret is not set in production mode. @pnicolli [#6972](https://github.com/plone/volto/issues/6972)

### Bugfix

- Fixed routes generation @pnicolli [#6907](https://github.com/plone/volto/issues/6907)
- Fixed route generation. @pnicolli [#6908](https://github.com/plone/volto/issues/6908)

### Internal

- Use ESlint 9, fix code. @sneridagh [#6775](https://github.com/plone/volto/issues/6775)
- Update react-router version to match the catalog one. @sneridagh [#6777](https://github.com/plone/volto/issues/6777)

## 1.0.1 (2025-02-08)

### Internal

- Update internal `peerDependencies` to include React 19.
  Update TS version. @sneridagh [#6641](https://github.com/plone/volto/issues/6641)

## 1.0.0 (2025-01-24)

### Bugfix

- Initial implementation.
  Added `getAddonRoutesConfig` for configuring routes in add-ons. @sneridagh [#6599](https://github.com/plone/volto/issues/6599)

## 1.0.0-alpha.6 (2024-11-21)

### Feature

- Update RAC to 1.5.0 @sneridagh [#6498](https://github.com/plone/volto/issues/6498)

## 1.0.0-alpha.5 (2024-11-05)

### Internal

- Improve packaging. @sneridagh 

## 1.0.0-alpha.4 (2024-11-05)

### Internal

- Bump local `typescript` version. @sneridagh [#6461](https://github.com/plone/volto/issues/6461)
- Replace `parcel` with `tsup`. Better types, better tsconfig. Move to ESM. @sneridagh [#6468](https://github.com/plone/volto/issues/6468)

## 1.0.0-alpha.3 (2024-10-18)

## 1.0.0-alpha.2 (2024-10-18)

### Breaking

- Improve and group providers. @sneridagh
  Breaking:
    - The interface of the providers has changed. Please check the new one, and adapt your apps accordingly. [#6069](https://github.com/plone/volto/issues/6069)

### Internal

- Update typescript and vitest everywhere @sneridagh [#6407](https://github.com/plone/volto/issues/6407)

## 1.0.0-alpha.1 (2024-05-23)

### Internal

- Cleanup imports in RouterLocation provider @pnicolli [#6029](https://github.com/plone/volto/issues/6029)

## 1.0.0-alpha.0 (2024-05-13)

### Feature

- Initial implementation @sneridagh [#5887](https://github.com/plone/volto/issues/5887)

### Internal

- Improvements to the monorepo setup with utilities, especially ESLint. Build cached option to speedup operations. @sneridagh [#5969](https://github.com/plone/volto/issues/5969)
- Saner defaults for building deps, switch default to cached, add `build:force` command @sneridagh [#5980](https://github.com/plone/volto/issues/5980)
