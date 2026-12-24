# @plone/helpers Release Notes

<!-- Do *NOT* add new change log entries to this file.
     You should create a file in the news directory instead.
     For helpful instructions, please see:
     https://6.docs.plone.org/contributing/index.html#contributing-change-log-label
-->

<!-- towncrier release notes start -->

## 2.0.0-alpha.16 (2026-12-24)

### Feature

- Added `getChangedValues` to the form store, which returns the top-level values that differ from the initial values. @sneridagh [#365](https://github.com/plone/aurora/issues/365)
- Added `composeSchema`, which composes schema enhancers as in Volto, and let `setOptions` of a form store replace its `validators`. @sneridagh [#571](https://github.com/plone/aurora/issues/571)
- Added `getRelationTarget` and `getRelationImage`, which read the target and the image of a `Relation Choice` field such as `preview_image_link` in both serializations: one summary (plone.restapi) or a list with one summary (Nick). @sneridagh [#603](https://github.com/plone/aurora/issues/603)
- Added `resolveBlockVariation`, which returns the variation a block selects or its default one, and `withVariationField`, which adds the "Variation" field to a block's schema. @sneridagh [#613](https://github.com/plone/aurora/issues/613)
- A style field marked `styleField: { storeDefault: false }` applies its default without storing it in the block's data. @sneridagh 

## 2.0.0-alpha.15 (2026-12-10)

### Feature

- Added `getItemHref`, the link to an item for a visitor: the item's `@id`, or its file's download or browser view for the types in `config.settings.downloadableObjects` and `config.settings.viewableInBrowserObjects`, for anonymous users. @ericof [#591](https://github.com/plone/aurora/issues/591)

## 2.0.0-alpha.14 (2026-12-06)

### Feature

- Added `useBlockContainer()`, which tells a block the container it is rendered in, such as a grid column: the container's type and data, and the column's position, width weight and the grid's total. @Humanaice 

## 2.0.0-alpha.13 (2026-12-04)

### Feature

- Added `ColumnWidthContext`, `useColumnWidth` and `parseColumnWidth`, which tell blocks the share of the content width of the column they render in. @sneridagh 

## 2.0.0-alpha.12 (2026-11-06)

### Feature

- A form validator can report the errors of the fields inside its field, such as the fields of the items of a list, by returning them by relative path. The form state has a `submitCount`, the number of submit attempts. @sneridagh 

## 2.0.0-alpha.11 (2026-10-30)

### Bugfix

- `@plone/registry` is a peer dependency only, for registry 3 and 4, so apps such as Volto use their own registry instead of getting a second copy, whose configuration helpers would read. Apps must depend on `@plone/registry` themselves, as Plone Aurora and Volto already do. @sneridagh 

## 2.0.0-alpha.10 (2026-10-29)

### Feature

- Added a form layer: `createFormStore`, and the `useFormStore`, `FormProvider`, `useFormContext`, `useSchemaField`, `useFieldValue`, `useSetFieldValue` and `useFormState` React bindings. Each form keeps its values and field state in a Jotai store of its own, and each field subscribes only to its own path. Also added the `Path` and `PathValue` types and the `getByPath` and `setByPath` utilities. @sneridagh 
- Added the `isBlockRestricted` and `applySchemaEnhancer` block helpers. @sneridagh 
- Form store validators can return several messages, `FieldErrors` lists the messages of each field, and the new `setServerErrors()` shows errors set from outside, for example by the server. @sneridagh 

### Internal

- Removed the test, spec, and story `exclude` entries from `tsconfig.json` that never matched any file, documenting that `check:ts` type-checks them. @sneridagh 
- Typed the focused atom helpers with `Path` and `PathValue` instead of TanStack Form types, and removed the `@tanstack/react-form` dev dependency. @sneridagh 

## 2.0.0-alpha.9 (2026-10-03)

### Internal

- The `release` scripts now take the GitHub token from `gh auth token` when `GITHUB_TOKEN` is not set, and run `towncrier` with `uvx` instead of `pipx`. @sneridagh 

## 2.0.0-alpha.8 (2026-09-21)

### Internal

- Replaced remaining `Seven` references with `Plone Aurora` in code comments. @sneridagh 

## 2.0.0-alpha.7 (2026-07-02)

### Feature

- Added a reusable `getContentIcon` helper for resolving configured content type icons. @pnicolli @giuliaghisini 
- Added shared block anatomy helpers and the `ploneBlock` node type constant. @sneridagh 

### Bugfix

- Preserved resolved style field values even when the selected definition does not contribute CSS styles. @sneridagh 

### Internal

- Unify Makefile files across the packages. @ionlizarazu 

## 2.0.0-alpha.6 (2026-05-13)

### Bugfix

- Make the import for the styleFields helper resilient and Volto-compatible. @sneridagh 

## 2.0.0-alpha.5 (2026-05-08)

### Feature

- Added shared helpers to derive schema-driven style fields, resolve their style definitions, and read or write nested style field values. @sneridagh 

## 2.0.0-alpha.4 (2026-05-07)

### Internal

- Added AGENTS.md file. @pnicolli 
- Aligned Helpers' local formatting and typecheck scripts with the monorepo-wide package script cleanup. 

## 2.0.0-alpha.3 (2026-04-16)

### Feature

- Added `isDeepEqual`. @sneridagh [#7921](https://github.com/plone/volto/issues/7921)
- Add isInternalURL helper. @tedw87 [#8004](https://github.com/plone/volto/issues/8004)

## 2.0.0-alpha.2 (2025-12-23)

### Feature

- Improve typings in atom helpers. @sneridagh [#7549](https://github.com/plone/volto/issues/7549)

## 2.0.0-alpha.1 (2025-09-29)

### Feature

- Added atom helpers `InitAtoms`. @sneridagh [#6999](https://github.com/plone/volto/issues/6999)
- Moved the Jotai Atoms helpers here. @sneridagh [#7346](https://github.com/plone/volto/issues/7346)
- Added `hasBlocksData` block helper. @sneridagh [#7372](https://github.com/plone/volto/issues/7372)

### Internal

- Added `flattenToAppURL` helper. @giuliaghisini [#7133](https://github.com/plone/volto/issues/7133)
- Add languageMap Helper @nileshgulia1 [#7352](https://github.com/plone/volto/issues/7352)

## 2.0.0-alpha.0 (2025-05-24)

### Internal

- Use ESlint 9, fix code. @sneridagh [#6775](https://github.com/plone/volto/issues/6775)

## 1.0.2 (2025-02-08)

### Internal

- Update internal `peerDependencies` to include React 19.
  Update TS version. @sneridagh [#6641](https://github.com/plone/volto/issues/6641)

## 1.0.1 (2025-01-24)

### Internal

- Centralize `tsconfig`. @sneridagh [#6536](https://github.com/plone/volto/issues/6536)

## 1.0.0 (2024-12-12)

### Internal

- First release. @sneridagh [#1](https://github.com/plone/volto/issues/1)
- Added experimental notice @sneridagh [#6069](https://github.com/plone/volto/issues/6069)
- Update `typescript` and `vitest` everywhere @sneridagh
  Use tsup for bundling. @sneridagh [#6407](https://github.com/plone/volto/issues/6407)
