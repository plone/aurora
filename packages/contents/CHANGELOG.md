# @plone/contents Release Notes

<!-- Do *NOT* add new change log entries to this file.
     You should create a file in the news directory instead.
     For helpful instructions, please see:
     https://6.docs.plone.org/contributing/index.html#contributing-change-log-label
-->

<!-- towncrier release notes start -->

## 1.0.0-alpha.14 (2027-01-01)

### Feature

- The session is renewed while the contents view is open. @sneridagh [#657](https://github.com/plone/aurora/issues/657)

## 1.0.0-alpha.13 (2026-12-24)

### Feature

- Added the Catalan, German, Spanish and Brazilian Portuguese translations, and completed the Italian ones. @sneridagh 

## 1.0.0-alpha.12 (2026-12-10)

### Bugfix

- `@plone/contents` no longer replaces the content type icons of `@plone/layout`, so Video and Collection keep their icons and File shows the attachment icon. @ericof [#589](https://github.com/plone/aurora/issues/589)

## 1.0.0-alpha.11 (2026-12-06)

### Bugfix

- Described the cells of the contents table by their column header, for screen readers. @giuliaghisini 
- Showed the type of an item in a tooltip on hover of its icon, which stays out of the tab order. @giuliaghisini 

## 1.0.0-alpha.10 (2026-12-03)

### Bugfix

- Declare the dependencies on the other `@plone/*` packages as caret ranges (`workspace:^`), not exact versions: a project that installs a newer release of one of them no longer gets two copies of it, such as two configuration registries of `@plone/registry`. @sneridagh 

## 1.0.0-alpha.9 (2026-12-03)

### Feature

- Linked the site icons, the `apple-touch-icon` and the web app manifest with `iconLinks` from `@plone/layout`, so that add-ons can override the icons with their `public` folder. @sneridagh 

### Bugfix

- Used `ToolbarBackButton` from `@plone/layout` for the back button in the toolbar of the contents route. @giuliaghisini [#533](https://github.com/plone/aurora/issues/533)

### Internal

- Removed the styles and attributes of the contents table that the Quanta `Table` now applies by default. @giuliaghisini 

## 1.0.0-alpha.8 (2026-12-01)

### Breaking

- Rebuilt the contents row actions, rearrange and column menus on Quanta `Menu` and `Popover` with Tailwind, removed `PopoverListItem` and the package CSS files, and stopped loading the `@plone/components` and `quanta.css` stylesheets in the contents layout. Shadows of `ItemActionsPopover` or `RearrangePopover` need updating. @sneridagh 

### Feature

- Polished the folder contents view after the Quanta Figma design: full-width table with taller rows, light blue selected rows, and a Quanta `SearchField` filter. @sneridagh 
- Protected the `@@contents` view with the `folderContents` action, like Volto: users without it get an Unauthorized page. The toolbar of the view now has the edit, back, add content and more buttons, and the personal tools. @sneridagh 
- The contents view always shows the row "More options" button and every toolbar action, disabled until it can be used, so users don't have to discover them. The toolbar is a single tab stop where the arrow keys move between actions, and each row button names its item. @sneridagh 
- The contents view shows a line where a dragged row will land, for mouse and keyboard drags, and dims the dragged row. @sneridagh 

### Bugfix

- Fixed the contents view's results count for screen readers, which read out an i18n error, and made it count every match with singular and plural forms. Items without a workflow state, like images and files, keep their dash on screen but are announced as "No workflow state". @sneridagh 
- Fixed the focus styles of the fields in the contents view modals, made Change state skip the selected items without a workflow and disabled it when none has one, disabled the state select and its confirm button when the selected items share no transition, and kept the selection when a modal closes without saving. @giuliaghisini 
- The contents view no longer lets you drag a row when the table shows only one item. @giuliaghisini 

## 1.0.0-alpha.7 (2026-12-01)

### Bugfix

- Fixed the TypeScript errors in `@plone/contents`. @sneridagh [#454](https://github.com/plone/aurora/issues/454)
- Fixed the React warning "Encountered a script tag while rendering React component" when navigating between the public UI, the CMS UI and the contents view. @sneridagh 

### Internal

- Removed `../icons/src/svg.d.ts` from the TypeScript configuration: the `*.svg?react` declaration comes from `@plone/types`. @sneridagh 
- Replaced the imports from the app with `@plone/react-router/context`, `@plone/react-router`, `@plone/types` and `@plone/registry/styles/*`, so the package no longer depends on being inside the Plone Aurora monorepo. @sneridagh 

## 1.0.0-alpha.6 (2026-11-06)

### Feature

- The contents view's modals use Quanta's `ModalSheet`, so on mobile they open as a bottom sheet that can be swiped away. @sneridagh 

### Bugfix

- The folder contents modals no longer span the whole screen on desktop. They follow the Figma widths: 600 px for the forms, 360 px for the delete confirmation and 660 px for the upload. @sneridagh 

## 1.0.0-alpha.5 (2026-10-30)

### Bugfix

- Added `data-locale` with the interface language to `<html>`, so the client starts in the language the server detected. @sneridagh [#354](https://github.com/plone/aurora/issues/354)

## 1.0.0-alpha.4 (2026-10-29)

### Breaking

- Renamed the Contents view resource routes from `/@@contents/@@<action>` to `/@@contents/@<action>` (`delete`, `upload`, `rename`, `workflow`, `tags`, `properties`, `order` and `paste`): resources use a single `@`, like the REST API endpoints, and views use `@@`. Update any code that calls the old URLs. @sneridagh 

### Feature

- The Contents view resource routes (`@@contents/@delete`, `@upload`, `@rename`, `@workflow`, `@tags`, `@properties`, `@order` and `@paste`) no longer get the content loaded by the root middleware. @sneridagh 
- The `@plone/components` components are rendered from the component registry with `config.getComponent`, so add-ons can override them. @pnicolli 
- The page size of the Contents view can be set with `config.settings.contentsPageSize`. It defaults to 10, as before. @sneridagh 

### Bugfix

- The Contents view no longer marks every item as expired or scheduled when the backend sends `null` for an unset expiration or effective date, as `plone/nick` does. Reported by @mpalomaki. @sneridagh 

### Internal

- Removed the test, spec, and story `exclude` entries from `tsconfig.json` that never matched any file, documenting that `check:ts` type-checks them. @sneridagh 
- The contents modals import `Heading` from `@plone/quanta`. @sneridagh 
- The contents table uses Quanta's `Pagination`, instead of the one from `@plone/components`. @pnicolli 
- The contents view's popovers use Quanta's `Popover`, `Dialog` and `Checkbox`, and the item actions use React Aria Components' `Button`, instead of the ones from `@plone/components`. @pnicolli 
- The properties modal converts the effective and expiration dates for the Quanta date controls. @sneridagh 
- The upload modal uses Quanta's `Text`, which replaces `DropZoneText`. @sneridagh 
- Updated React Aria Components to 1.22, and moved all React Aria packages and `tailwindcss-react-aria-components` into the pnpm catalog. @sneridagh 

## 1.0.0-alpha.3 (2026-10-03)

### Internal

- Added a visual regression test for the contents listing. @sneridagh [#199](https://github.com/plone/aurora/issues/199)
- Import icons from `@plone/icons`. Import Quanta components from `@plone/quanta`. @pnicolli 
- The `release` scripts now take the GitHub token from `gh auth token` when `GITHUB_TOKEN` is not set, and run `towncrier` with `uvx` instead of `pipx`. @sneridagh 

## 1.0.0-alpha.2 (2026-09-29)

### Feature

- Implemented the Rename, Change state (workflow), Tags, and Properties bulk actions in the folder contents view, replacing the previous placeholder buttons. @nils-pzr 

## 1.0.0-alpha.1 (2026-09-21)

### Internal

- Updated repository metadata and internal planning docs to reference `plone/aurora` instead of `plone/volto`/`Seven`. @sneridagh 

## 1.0.0-alpha.0 (2026-09-05)

### Feature

- Added the `@plone/contents` package with Seven folder contents views, actions, upload, ordering, filtering, and pagination. @pnicolli @giuliaghisini 

### Internal

- Adapted routes to React Router v8's renamed loader/action context fields and `meta()` match shape. @sneridagh 
- Declared the catalog-managed i18next version as a peer dependency to keep react-i18next instances unified. @sneridagh 
- Updated contents route imports and TypeScript app type resolution to use the `@plone/aurora` app alias. @sneridagh
