# @plone/controlpanels Release Notes

<!-- Do *NOT* add new change log entries to this file.
     You should create a file in the news directory instead.
     For helpful instructions, please see:
     https://6.docs.plone.org/contributing/index.html#contributing-change-log-label
-->

<!-- towncrier release notes start -->

## 1.0.0-alpha.8 (2026-12-24)

### Feature

- Added the foundation of the users and groups control panel, without screens yet: its data model, the `UsersGroupsDriver` interface and capabilities, the paths and messages, and the pure rules for direct and inherited roles, nested groups, Manager protection and self-lockout. `RestApiBackend` has a new `directRoles` flag. @sabrina-bongiovanni [#479](https://github.com/plone/aurora/issues/479)
- Added `createUsersGroupsRestApiDriver`, the plone.restapi mapping of the users and groups control panel: it keeps inherited roles from being saved as direct ones, adds a new user's groups one by one and reports the ones that failed, takes a user's roles and groups off before deleting them (Plone would give them back to a new user with the same id) and says what was cleared when a later step fails, reports each failed item of a bulk change, and works around the group listing limits of plone.restapi 10.3.0. @sabrina-bongiovanni [#479](https://github.com/plone/aurora/issues/479)
- Added the user sheet to the users and groups control panel: a user's profile, roles and groups, saved together, with password reset and deletion, and an "Add user" dialog. What a Site Administrator can't change, and what would lock you out, is disabled with the reason, and unsaved changes ask before they are lost. @sneridagh [#479](https://github.com/plone/aurora/issues/479)
- Added `UsersGroupsPanel`, the first screen of the users and groups control panel: a read-only list of the users with search, filters by group and role, sorting, and badges that tell direct roles from the ones inherited from a group. With "many users", it lists users only after a search. @sneridagh [#479](https://github.com/plone/aurora/issues/479)
- Added `createUsersGroupsMockDriver`, an in-memory users and groups driver with fixtures, for tests and stories: it behaves like plone.restapi 10.3.0 for inherited roles, groups and what a Site Administrator is refused. @sabrina-bongiovanni [#479](https://github.com/plone/aurora/issues/479)
- Reworked the screens of the users and groups control panel after its design: reasons next to what is locked, what each change does before confirming it, a sidebar with the groups next to the matrix, an import in three steps that can go on after Plone stops, and layouts for small screens. The last Manager of a site can't be deleted or lose the role. @sneridagh [#479](https://github.com/plone/aurora/issues/479)
- Added the Groups tab to the users and groups control panel: a group's title, description, email and roles, its members, both users and other groups, and dialogs to add and delete groups. A group that would end up inside itself can't be added, and the roles a group gets from its parents are shown but never saved as its own. @sneridagh [#479](https://github.com/plone/aurora/issues/479)
- Added the Memberships tab to the users and groups control panel: a grid of users and groups, with search, filters kept in the URL, and full keyboard support. Each change is saved at once, a cell that can't be changed says why, and all the listed users can be added to or removed from a group. It can also show each user's roles. @sneridagh [#479](https://github.com/plone/aurora/issues/479)
- Added CSV import and export to the Users tab of the users and groups control panel. Before anything is imported, a preview shows what is wrong with each row and what is left out of it, e.g. the roles that users of an exported file only get from their groups. Then it reports the users who couldn't be created or added to a group. @sneridagh [#479](https://github.com/plone/aurora/issues/479)
- Added bulk actions to the users and groups control panel: add several users to a group or remove them from one, assign or remove a role, send password resets, and delete users or groups. Whoever can't be changed is left out, with the reason, and a change that fails for some says for whom, to try only those again. @sneridagh [#479](https://github.com/plone/aurora/issues/479)
- Added the content rules control panel, with a list of the rules, a page for each rule and one for the rules of a folder, and its plone.restapi driver. @sneridagh [#634](https://github.com/plone/aurora/issues/634)
- Completed the Catalan, German, Spanish and Brazilian Portuguese translations, and aligned the role names with Plone. @sneridagh 

### Bugfix

- "Copy error details" of the CSV import of users no longer copies names and email addresses, and the hint above the lists of users and groups and the member counts next to the matrix have enough contrast. @sneridagh [#479](https://github.com/plone/aurora/issues/479)
- `errorMessage` leaves query strings out of the messages it returns, so searches in a request's query string never reach the screens. @sabrina-bongiovanni [#479](https://github.com/plone/aurora/issues/479)
- Notifications stay above the Save bar of the sheets of a user and a group. @sneridagh [#479](https://github.com/plone/aurora/issues/479)
- Made the list of the content rules control panel fit narrow screens, such as phones: each rule is a card, with its switch and its menu in view. @sneridagh [#638](https://github.com/plone/aurora/issues/638)

### Documentation

- Documented the users and groups control panel: a guide for administrators, how to use it in an app, and how to check it with a screen reader. @sneridagh [#479](https://github.com/plone/aurora/issues/479)

## 1.0.0-alpha.7 (2026-12-24)

### Feature

- Add the Undo control panel: `UndoControlPanel`, which lists the transactions of the site and undoes the selected ones after asking, its `UndoDriver` interface, `createRestApiUndoDriver` on plone.restapi's `@transactions`, and `createMockUndoDriver`, which undoes like the ZODB does. @giulio-red-turtle [#535](https://github.com/plone/aurora/issues/535)

## 1.0.0-alpha.6 (2026-12-03)

### Bugfix

- Declare the dependencies on the other `@plone/*` packages as caret ranges (`workspace:^`), not exact versions: a project that installs a newer release of one of them no longer gets two copies of it, such as two configuration registries of `@plone/registry`. @sneridagh 

## 1.0.0-alpha.5 (2026-12-03)

### Internal

- Moved what every control panel needs from the content types control panel to `src/shared/`: `useDriverData`, `RestApiRequest`, `errorMessage`, and `detectRestApi`, the one backend detection that all control panels share, which now answers with a `RestApiBackend`. Added `useDebouncedValue`, `settleAll` and `withQuery` for the users and groups control panel. Every existing export is kept. @sabrina-bongiovanni [#479](https://github.com/plone/aurora/issues/479)
- Stopped importing `@plone/icons/icons.css`: `Icon` needs no stylesheet anymore. @sneridagh 

## 1.0.0-alpha.4 (2026-12-01)

### Bugfix

- Declared `tailwindcss` as an optional peer dependency, so Plone Aurora generates the classes of the control panels in an app that installs them from npm. @sneridagh 

### Internal

- Added a `build` script that builds `dist/controlpanels.css`, which `make build-deps` and `pnpm build:deps` now run. `build:css` still works. @sneridagh 

## 1.0.0-alpha.3 (2026-11-25)

### Bugfix

- Find `@content-types` and the site's own type on backends whose site root isn't a `Plone Site`, such as Nick's `Site`: `detectRestApi` reads the site root's type, and `ContentTypesBackend` has it as `siteType`. @sneridagh 

## 1.0.0-alpha.2 (2026-11-22)

### Feature

- The unsaved-changes dot of the content type tabs matches the error dot of the editor's fieldset tabs, and the new Quanta tabs space it. @sneridagh 

## 1.0.0-alpha.1 (2026-11-21)

### Feature

- Add the `@plone/controlpanels` package, with the content types control panel's data model, its driver interface and a mock driver. @sneridagh [#269](https://github.com/plone/aurora/issues/269)
- Add `createRestApiDriver`, the content types driver for plone.restapi, and `detectRestApi`. It uses `@content-types`, `@behaviors` and `@workflows` (plone/plone.restapi#2061) when the backend has them, and `@controlpanels/dexterity-types` otherwise. Every app passes its own `request` function, with its credentials. The payload translations moved here from `@plone/cmsui`. @sneridagh 
- Add the Behaviors tab to a content type's page: the behaviors that add fields as an ordered list, reorderable by drag and drop or with Alt and the arrow keys, the features in their own group, a preview of the edit form, a switch between the variants of a behavior, and a dialog to add behaviors, with their ids and searchable by them, that explains the ones that overlap. `ContentTypesDriverProvider` takes `behaviorMetadata`, which describes behaviors beyond what the backend says, over defaults for the core behaviors. @sneridagh 
- Add the Fields tab to a content type's page: every field of the edit form by fieldset, with the fields from behaviors locked, a side sheet to edit the type's own fields, dialogs to add fields and fieldsets, and reordering by drag and drop or with the keyboard. Drivers now list the field types and have a `fieldsetOrder` capability. @sneridagh 
- Add the Workflow tab to a content type's page: the type's workflow with its states, who can see items in each, and its transitions, and a three-step dialog to change it. The dialog suggests a new state for each current state that keeps who can see the items, shows how many items are in each, warns when items become less visible, and says what changes before anything does. `WorkflowChangeRequest` takes `followDefault`. @sneridagh 
- Add the content type page: tabs with their own URLs, one save for every tab with a save bar and a mark on changed tabs, a dialog before leaving with unsaved changes, and the Settings tab. @sneridagh 
- Add the content types list, with search, an Addable filter and switch, a menu for each type, and dialogs to add, copy and delete types. @sneridagh 
- Change the workflow of several types at once from the type list's selection bar, and the site default workflow from the site defaults strip, with the same three-step dialog as a single type. The mapping step shows one table per current workflow. `ChangeWorkflowDialog` takes `types` and `siteDefault` instead of `type` and `count`. The site defaults strip also shows when the driver only knows the default workflow. @sneridagh 
- Follow the reviewed plone.restapi content types API (plone/plone.restapi#2070, #2090): a type's number of items is `content_count`, the Settings tab has "Show in navigation" instead of "Can be used as a folder's default page", and the Workflow tab says when a type's chain has other workflows, which changing the workflow replaces. The capability and settings field `defaultPage` is now `inNavigation`. @sneridagh 
- Ship `dist/controlpanels.css` for apps without Tailwind, such as Volto: the classes of the screens and of the Quanta components they render, with Tailwind's reset, scoped to `.plone-controlpanels` and without cascade layers. `ControlPanelsScope` sets the scope, and renders popovers, dialogs and sheets inside it. `pnpm build:css` builds it, and releases build it too. @sneridagh 
- The control panels are translated like `@plone/plate`: `ControlPanelsProvider` takes a `t` function in react-i18next's shape instead of `translate`, apps on react-intl pass `translationFromIntl(intl)`, and the messages use `{{placeholder}}`s. The translations ship in `src/locales`, in English, German, Spanish, Italian, Catalan and Brazilian Portuguese, and load in Plone Aurora with the add-on. `pnpm i18n` updates the English catalog from the code. @sneridagh 
- `ContentTypesDriverProvider` takes `stateColors`, the colors of workflow states by state id, and `useStateColor()` returns the color to show a state with. The README explains how a state's color is chosen, and how to set the colors of a new workflow. @sneridagh 

### Bugfix

- Show the rows of the workflow change dialog's mapping step in the order of the current workflow's states, whatever order the driver sends them in. @sneridagh
