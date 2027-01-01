# @plone/client Release Notes

<!-- You should *NOT* be adding new change log entries to this file.
     You should create a file in the news directory instead.
     For helpful instructions, please see:
     https://6.docs.plone.org/volto/developer-guidelines/contributing.html#create-a-pull-request
-->

<!-- towncrier release notes start -->

## 2.0.0-alpha.20 (2027-01-01)

### Feature

- Added `loginRenew`, which exchanges a valid token for a new one. @sneridagh [#657](https://github.com/plone/aurora/pull/657)

## 2.0.0-alpha.19 (2027-01-01)

### Feature

- Added the `expandParams` argument to `getContent`, which sends parameters to the expanded components. @sneridagh [#659](https://github.com/plone/aurora/pull/659)

## 2.0.0-alpha.18 (2026-12-24)

### Feature

- Added `query` and `limit` to `getGroups`, `roles` and `users` to `updateGroup`, `b_size` to `getUser`, and `delete_localroles` and `delete_memberareas` to `deleteUser`. @sneridagh [#479](https://github.com/plone/aurora/pull/479)

### Bugfix

- Made the `username` of `createUser` optional, because Plone refuses it on a site that uses the email address as login name. @sneridagh [#72](https://github.com/plone/aurora/pull/72)
- `getContent` no longer drops the `expand` parameter when it gets a version, and `getHistoryVersion` returns typed content. @mliebischer @sneridagh [#120](https://github.com/plone/aurora/pull/120)
- `getPrincipals` encodes the search, so it can have characters such as `&` and `#`. @sneridagh [#479](https://github.com/plone/aurora/pull/479)

### Internal

- The releases use npm's staged publishing. @sneridagh 

## 2.0.0-alpha.17 (2026-12-24)

### Feature

- `getAllAliases` accepts the filters and the batching of the `@aliases` endpoint,
  and the new `uploadAliases` adds the aliases of a CSV file.
  @ilariamassa96 [#515](https://github.com/plone/aurora/pull/515)

## 2.0.0-alpha.16 (2026-12-06)

### Bugfix

- Fixed the double URL-encoding of the `query` parameter of `querystringSearch` on GET, which made backends that decode it once, such as Nick, reject the request. @sneridagh [#584](https://github.com/plone/aurora/pull/584)

## 2.0.0-alpha.15 (2026-12-06)

### Feature

- Sent the search options (`sort_on`, `sort_order`, `b_size`, `limit`, `b_start`, `fullobjects`) with `querystringSearch`, accepted the numbers and the boolean sort order that blocks store, added a `path` argument to search in a content object, and applied the `depth` of path criteria as Volto does. @nileshgulia1 

## 2.0.0-alpha.14 (2026-12-03)

### Bugfix

- `querystringSearch` now takes a `path`, the context of the search, and sends `b_start`, `b_size`, `limit`, `sort_on`, `sort_order`, `fullobjects` and `metadata_fields` along with the query, instead of only the query. @sneridagh 

## 2.0.0-alpha.13 (2026-12-01)

### Feature

- Replaced axios with the web `fetch` API, so that `@plone/client` runs in runtimes without Node.js, such as Cloudflare Workers or Vercel's Edge runtime, returns binary responses as a `Blob`, and logs under the `plone-client` debug namespace instead of `axios`. @sneridagh 

### Internal

- Removed the `debug` logging of the requests, whose Node.js entry loads the `tty` module, so the client runs on runtimes without Node.js. @sneridagh 

## 2.0.0-alpha.12 (2026-11-21)

### Feature

- Add `updateTypeSchema`, which replaces the fields and fieldsets of a type with `PUT /@types/{type}`. @sneridagh 

## 2.0.0-alpha.11 (2026-11-06)

### Bugfix

- Accept image and file payloads on content update, both a new upload and the stored file as the API sent it, matching createContent. @aryan7081 

## 2.0.0-alpha.10 (2026-10-29)

### Feature

- Support filtering relations by target and managing content rules on a specific content item. @sneridagh 

### Bugfix

- Allow clearing a user's home page URL when updating their profile. @sneridagh 

## 2.0.0-alpha.9 (2026-10-29)

### Feature

- Added `PloneClient.extend()` to add custom endpoint methods to the client, the augmentable `PloneClientExtensions` interface to type them, and exported `apiRequest`, `getBackendURL`, and their types. `PloneClient.initialize()` now returns an instance of the class it is called on. @sneridagh 
- Added the `b_size` argument to `getVocabulary`, to get a batch of a given size, or all the terms with `-1`. @sneridagh 

### Bugfix

- Accepted the choice tokens of `allow_discussion`, a stored `preview_image`, and `null` for the file fields, in the content data of `createContent` and `updateContent`. @sneridagh 
- Fixed the `@plone/types` dependency specifier, which was `workspace: *` instead of `workspace:*`. @sneridagh 
- Fixed the `PloneClient` constructor, which did not bind the endpoint methods to the instance, so detached methods like `const { getContent } = cli` lost `this`. @sneridagh 

### Internal

- Removed a nonexistent entry point from the `tsup` configuration. @sneridagh 
- Removed the test, spec, and story `exclude` entries from `tsconfig.json` that never matched any file, documenting that `check:ts` type-checks them. @sneridagh 

## 2.0.0-alpha.8 (2026-10-03)

### Internal

- The `release` scripts now take the GitHub token from `gh auth token` when `GITHUB_TOKEN` is not set, and run `towncrier` with `uvx` instead of `pipx`. @sneridagh 

## 2.0.0-alpha.7 (2026-09-29)

### Feature

- Added the optional `inherit` field to the `updateSharing` data schema. @jmevissen [#29](https://github.com/plone/aurora/pull/29)
- Added an optional `transition` argument to `createWorkflow` so any workflow transition can be triggered, not only `publish`. @nils-pzr 
- Allowed `updateContent` to set the `subjects` (tags) field. @nils-pzr 

## 2.0.0-alpha.6 (2026-09-21)

### Internal

- Replaced `__dirname` with `import.meta.dirname` in `vite.config.ts` to silence the Vite native config loader deprecation warning. @sneridagh 
- Updated package repository metadata and towncrier issue links from `plone/volto` to `plone/aurora`. @sneridagh 

## 2.0.0-alpha.5 (2026-07-02)

### Feature

- Added Sharing get and update methods @pnicolli 
- Allowed content update requests to include Plone ordering payloads. @pnicolli @giuliaghisini 
- Handled redirect responses from the backend when fetching content objects. @pnicolli 

### Bugfix

- Stopped the content and user data schemas from silently stripping fields they do not declare (e.g. `changeNote`, custom dexterity fields, custom member properties). Unknown keys are now passed through to the backend, which is the authority on which fields exist. @jmevissen [#129](https://github.com/plone/volto/pull/129)
- Fixed TypeScript error in `getTypes` test by narrowing `GetTypesResponse` union type before indexing. @arybakov05 [#6653](https://github.com/plone/volto/pull/6653)

### Internal

- Unify Makefile files across the packages. @ionlizarazu 

## 2.0.0-alpha.4 (2026-05-07)

### Internal

- Added AGENTS.md file. @pnicolli 
- Aligned Client's shared tsconfig usage and local package scripts with the monorepo-wide typecheck cleanup. 
- Refreshed Client's local runtime and test dependency versions, including `axios`, `uuid`, `jsdom`, and `wait-on`, to match the current monorepo dependency baseline. 

## 2.0.0-alpha.3 (2026-04-16)

### Breaking

- Normalize client login arguments to follow all non-get argument shape, nesting them under a data argument. @sneridagh [#8111](https://github.com/plone/volto/pull/8111)
- Fixed inconsistent use of username argument instead of login in the login API client. @sneridagh [#8112](https://github.com/plone/volto/pull/8112)
- Align REST client path argument names with REST API semantics, using canonical keys like `id`, `type`, `name`, and `in_reply_to` across affected endpoints. @sneridagh 

### Feature

- Better zod support for upload files/images. @sneridagh [#7921](https://github.com/plone/volto/pull/7921)

### Bugfix

- Fix `getUsers` to handle the updated `@users` response format in `plone.restapi` 10. @davisagli 
- Fixed create and update content validation @pnicolli 

## 2.0.0-alpha.2 (2025-12-23)

### Internal

- Remove unused imports present, due to missing rule in ESlint. @sneridagh [#7395](https://github.com/plone/volto/pull/7395)

## 2.0.0-alpha.1 (2025-09-29)

### Bugfix

- Fix Zod schema for `update` endpoint. @sneridagh [#7118](https://github.com/plone/volto/pull/7118)
- Fixed related items payload schema. @deodorhunter [#7201](https://github.com/plone/volto/pull/7201)
- Fixed some lint/prettier issues. @sneridagh [#7346](https://github.com/plone/volto/pull/7346)

### Internal

- Add `@testing-library/react` to the catalog. @sneridagh [#7372](https://github.com/plone/volto/pull/7372)
- Remove not needed `vite`. @sneridagh

## 2.0.0-alpha.0 (2025-05-24)

### Feature

- Refactor plone client. @robgietema [#6889](https://github.com/plone/volto/pull/6889)

### Bugfix

- Fixed handling of errors that are not coming from the backend @pnicolli [#6901](https://github.com/plone/volto/pull/6901)
- Fixed name of the getType parameter @pnicolli [#6906](https://github.com/plone/volto/pull/6906)
- Fixed client test in `@types` endpoint. @sneridagh

### Internal

- Use ESlint 9, fix code. @sneridagh [#6775](https://github.com/plone/volto/pull/6775)
- Update vitest packages to match the catalog. @sneridagh [#6777](https://github.com/plone/volto/pull/6777)
- Update `vitest` version to catalog. @sneridagh [#6916](https://github.com/plone/volto/pull/6916)
- Remove no longer required dependency on glob. @sneridagh [#6944](https://github.com/plone/volto/pull/6944)

### Documentation

- Clean up `README.md`. @stevepiercy [#6894](https://github.com/plone/volto/pull/6894)

## 1.0.0-alpha.23 (2025-02-08)

### Internal

- Update Vite version. @sneridagh [#6640](https://github.com/plone/volto/pull/6640)
- Update internal `peerDependencies` to include React 19.
  Update TS version. @sneridagh [#6641](https://github.com/plone/volto/pull/6641)
- Test with Plone 6.1.0rc1. @sneridagh [#6682](https://github.com/plone/volto/pull/6682)
- Remove hard dependencies on `react`, use `peerDependencies` instead. @sneridagh [#6728](https://github.com/plone/volto/pull/6728)

## 1.0.0-alpha.22 (2025-01-24)

### Documentation

- Fix typo in README. @sneridagh [#6599](https://github.com/plone/volto/pull/6599)

## 1.0.0-alpha.21 (2025-01-15)

### Feature

- Import `getContent` bare fetcher. @sneridagh [#6594](https://github.com/plone/volto/pull/6594)

## 1.0.0-alpha.20 (2024-11-05)

### Internal

- Bump local `typescript` version. @sneridagh [#6461](https://github.com/plone/volto/pull/6461)
- Replace `parcel` with `tsup`. @sneridagh [#6466](https://github.com/plone/volto/pull/6466)

## 1.0.0-alpha.19 (2024-10-18)

### Feature

- Add support for the `depth` parameter on `getNavigationQuery`. @ebrehault [#6400](https://github.com/plone/volto/pull/6400)

### Internal

- Upgrade `@tanstack/react-query`. @sneridagh [#6069](https://github.com/plone/volto/pull/6069)
- Update Vite and vitest versions @sneridagh [#6373](https://github.com/plone/volto/pull/6373)
- Added watch script to package.json @pnicolli @deodorhunter [#6382](https://github.com/plone/volto/pull/6382)
- Update typescript and vitest everywhere @sneridagh [#6407](https://github.com/plone/volto/pull/6407)

## 1.0.0-alpha.18 (2024-10-03)

### Bugfix

- Fixed client copy mutation, cleanup up move mutation for consistency @pnicolli [#6349](https://github.com/plone/volto/pull/6349)

## 1.0.0-alpha.17 (2024-09-13)

### Documentation

- Add documentation about optional `token` parameter for `ploneClient` initialization. @MAX-786 [#6076](https://github.com/plone/volto/pull/6076)

## 1.0.0-alpha.16 (2024-06-06)

### Bugfix

- Fixed querystring search query type @pnicolli [#6034](https://github.com/plone/volto/pull/6034)
- Fixed login mutation @sneridagh [#6053](https://github.com/plone/volto/pull/6053)

### Internal

- Remove custom test runner, using `vitest` config instead @sneridagh [#6056](https://github.com/plone/volto/pull/6056)

## 1.0.0-alpha.15 (2024-05-23)

### Breaking

- Provider has been moved to `@plone/providers` @sneridagh [#5887](https://github.com/plone/volto/pull/5887)

### Bugfix

- Update `vite` to 5.1.5. @davisagli [#5942](https://github.com/plone/volto/pull/5942)
- Fixed path search bug @pnicolli [#6029](https://github.com/plone/volto/pull/6029)

### Internal

- Sync TypeScript version @sneridagh [#5912](https://github.com/plone/volto/pull/5912)
- Improvements to the monorepo setup with utilities, especially ESLint. Build cached option to speedup operations. @sneridagh [#5969](https://github.com/plone/volto/pull/5969)
- Saner defaults for building deps, switch default to cached, add `build:force` command @sneridagh [#5980](https://github.com/plone/volto/pull/5980)
- Un-pin `@tanstack/react-query` dependency @sneridagh [#6045](https://github.com/plone/volto/pull/6045)

## 1.0.0-alpha.14 (2024-03-05)

### Internal

- Upgrade TSQ to latest @sneridagh [#5824](https://github.com/plone/volto/pull/5824)

## 1.0.0-alpha.13 (2024-03-02)

### Internal

- Update dependencies @sneridagh [#5815](https://github.com/plone/volto/pull/5815)

### Documentation

- Reorganize `README.md`, merging content into authoritative locations. Add `awesome_bot` to check links in all READMEs. @stevepiercy [#5437](https://github.com/plone/volto/pull/5437)

## 1.0.0-alpha.12 (2024-01-02)

### Internal

- Re-release alpha.11 as alpha.12 with fixed deps @sneridagh [#0](https://github.com/plone/volto/pull/0)

## 1.0.0-alpha.11 (2024-01-02)

### Internal

- Transfer @plone/client into the Volto monorepo @sneridagh [#5490](https://github.com/plone/volto/pull/5490)
- Move and unify Types under @plone/types @sneridagh [#5493](https://github.com/plone/volto/pull/5493)
- ESlint general improvements @sneridagh [#5548](https://github.com/plone/volto/pull/5548)

## 1.0.0-alpha.10 (2023-10-28)

### Bugfix

- Better interfaces for content expanders @sneridagh [#46](https://github.com/plone/plone.restapi-client/pull/46)

## 1.0.0-alpha.9 (2023-10-24)

### Bugfix

- Fix React `@types` dependencies @sneridagh [#45](https://github.com/plone/plone.restapi-client/pull/45)


## 1.0.0-alpha.8 (2023-10-23)

### Feature

- Add error handling and debug to APIRequest. Enhance expanders type. @sneridagh [#44](https://github.com/plone/plone.restapi-client/pull/44)


## 1.0.0-alpha.7 (2023-10-14)

### Feature

- Added React Provider and related hook. Fix build. @sneridagh [#43](https://github.com/plone/plone.restapi-client/pull/43)


## 1.0.0-alpha.6 (2023-08-31)

### Bugfix

- Fix library extensions, remove custom lib name @sneridagh [#41](https://github.com/plone/plone.restapi-client/pull/41)


## 1.0.0-alpha.5 (2023-08-30)

### Bugfix

- Fix build, add new externals, fix imports in index.ts @sneridagh [#40](https://github.com/plone/plone.restapi-client/pull/40)


## 1.0.0-alpha.4 (2023-08-29)

### Feature

- Add more services to restapi, namely addons and database along with their tests and associated types @hemant-hc [#21](https://github.com/plone/plone.restapi-client/pull/21)
- Add more services to restapi, namely groups, history and users along with their tests and associated types @hemant-hc [#25](https://github.com/plone/plone.restapi-client/pull/25)
- Add more services to restapi, namely navroot, querystring, types, vocabularies and workflow along with their tests and associated types @hemant-hc [#27](https://github.com/plone/plone.restapi-client/pull/27)
- Add more services to restapi, namely lock, registry and site along with their tests and associated types @hemant-hc [#28](https://github.com/plone/plone.restapi-client/pull/28)
- Add more services to restapi, namely workingcopy, principals and copymove along with their tests and associated types @hemant-hc [#29](https://github.com/plone/plone.restapi-client/pull/29)
- Add more services to restapi, namely linkintegrity, roles, system, transactions, upgrade and userschema along with their tests and associated types @hemant-hc [#30](https://github.com/plone/plone.restapi-client/pull/30)
- Add more services to restapi, namely controlpanel, querysources, sources, querystring-search, search, roles and relations along with their tests and associated types @hemant-hc [#31](https://github.com/plone/plone.restapi-client/pull/31)
- Add more services to restapi, namely comments, email notification, email send and translations along with their tests and associated types @hemant-hc [#32](https://github.com/plone/plone.restapi-client/pull/32)
- Add custom hooks for all the actions @hemant-hc [#33](https://github.com/plone/plone.restapi-client/pull/33)
- Add documentation for all the actions and misc functions @hemant-hc [#34](https://github.com/plone/plone.restapi-client/pull/34)
- Add custom hooks for login and revertHistoryMutation actions @hemant-hc [#35](https://github.com/plone/plone.restapi-client/pull/35)
- Add documentation for future improvements in @plone/client @hemant-hc [#38](https://github.com/plone/plone.restapi-client/pull/38)

### Bugfix

- Fixed naming convetions for actions and minor formatting changes @hemant-hc [#26](https://github.com/plone/plone.restapi-client/pull/26)
- Remove duplicate lines of code @hemant-hc [#36](https://github.com/plone/plone.restapi-client/pull/36)

### Documentation

- Amend documentation - Add deployment to RTD @sneridagh [#39](https://github.com/plone/plone.restapi-client/pull/39)


## 1.0.0-alpha.3 (2023-07-24)

### Feature

- Expanders support in getContent requests @sneridagh [#23](https://github.com/plone/plone.restapi-client/pull/23)


## 1.0.0-alpha.2 (2023-07-23)

### Feature

- Add more services to restapi, namely breadcrumbs, navigation and contextnavigation @hemant-hc [#15](https://github.com/plone/plone.restapi-client/pull/15)
- Add actions for actions and aliases services [#16](https://github.com/plone/plone.restapi-client/pull/16)

### Internal

- Refactoring plone client to use axios replacing superagent @hemant-hc [#22](https://github.com/plone/plone.restapi-client/pull/22)


## 1.0.0-alpha.1 (2023-07-13)

### Bugfix

- Expose ploneClient in index @sneridagh [#17](https://github.com/plone/plone.restapi-client/pull/17)


## 1.0.0-alpha.0 (2023-07-12)

### Feature

- Refactor some parts, folder reorder, content CRUD API @hemant-hc [#13](https://github.com/plone/plone.restapi-client/pull/13)
- Improve content CRUD Types @hemant-hc [#14](https://github.com/plone/plone.restapi-client/pull/14)
