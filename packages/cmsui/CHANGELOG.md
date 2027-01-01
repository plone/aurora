# @plone/cmsui Release Notes

<!-- Do *NOT* add new change log entries to this file.
     Instead create a file in the news directory.
     For helpful instructions, see:
     https://6.docs.plone.org/contributing/index.html#change-log-entry
-->

<!-- towncrier release notes start -->

## 1.0.0-alpha.29 (2027-01-01)

### Feature

- The session is renewed while a view is open, through the `@login-renew` route. A content form keeps its changes when they are saved after the session has ended, or when Plone refuses to save them, instead of leaving for the login page. @sneridagh [#657](https://github.com/plone/aurora/issues/657)

### Bugfix

- The login page opens for a user whose token the backend refuses, and the views that need a login lead to it, instead of an error page. @sneridagh [#657](https://github.com/plone/aurora/issues/657)

## 1.0.0-alpha.28 (2026-12-24)

### Feature

- Redesigned the source of the translation view as a Quanta panel: it shows the blocks with the site's theme, and the values of the fieldset selected in the form. It starts closed on phones, and its links open in a new tab. The block settings sidebar starts closed in this view. @sneridagh [#23](https://github.com/plone/aurora/issues/23)
- Added the `/register` route, where visitors create their own account. The form asks for the username and the password only if the security settings of the site need them, and the page tells visitors when registration is closed. The login page links to it only while registration is open. @ArneRiehn @sneridagh [#72](https://github.com/plone/aurora/issues/72)
- Rebuilt the History view (`@@history`) with the Quanta components: view and revert to a version, and review what changed between two versions in the new `@@diff` view. @mliebischer @sneridagh [#120](https://github.com/plone/aurora/issues/120)
- Added the users and groups control panel, at `/@@controlpanel/users-groups`, for Managers and Site Administrators. For now it lists the users, with search, filters and their direct and inherited roles. The URLs of Volto's `users`, `groups` and `usergroupmembership` control panels redirect to it. @sneridagh [#479](https://github.com/plone/aurora/issues/479)
- The users and groups control panel has a Groups tab, to add, edit and delete groups and change their members. @sneridagh [#479](https://github.com/plone/aurora/issues/479)
- Added CSV import and export of users to the users and groups control panel. @sneridagh [#479](https://github.com/plone/aurora/issues/479)
- Added the memberships section to the users and groups control panel, at `/@@controlpanel/users-groups/memberships`. @sneridagh [#479](https://github.com/plone/aurora/issues/479)
- The users and groups control panel changes several users or groups at once, each time with a single request to Aurora. @sneridagh [#479](https://github.com/plone/aurora/issues/479)
- Added side margins to the users and groups control panel on small screens, and kept its selection bar above the toolbar. @sneridagh [#479](https://github.com/plone/aurora/issues/479)
- The users and groups control panel adds, edits and deletes users. Its changes go through a resource route that only answers this site's own pages. @sneridagh [#479](https://github.com/plone/aurora/issues/479)
- Added the "Content Rules" control panel (`@@controlpanel/content-rules`), which so far only Classic UI had: it lists the rules with what they do, where, and why they can't run, and edits each one on a single page. The rules page of a folder (`@@rules/<path>`) shows the same data from the folder's side, with the rules it gets from the folders above. @sneridagh [#634](https://github.com/plone/aurora/issues/634)
- Completed the Catalan, German, Italian, Spanish and Brazilian Portuguese translations. @sneridagh 

### Bugfix

- Fixed the translation view emptying tables, code blocks, callouts, toggles, columns, accordions and grids: they keep the source's text. A table made the view fail with a server error. @sneridagh [#23](https://github.com/plone/aurora/issues/23)
- Fixed setting a password from the link in Plone's email on a site that uses the email address as login name. @sneridagh [#72](https://github.com/plone/aurora/issues/72)
- Translated a label of the recurrence widget that was always in English. @sneridagh 

### Internal

- Moved the page frame that the login, registration and password reset pages share to `AuthLayout`, and their validators to `helpers/authValidators.ts`. @sneridagh [#72](https://github.com/plone/aurora/issues/72)
- Added accessibility tests with axe, visual regression tests, and a test of the emails with a link to choose a password, for the users and groups control panel. @sneridagh [#479](https://github.com/plone/aurora/issues/479)
- Added an acceptance test for the toasts in front of an open sheet, in the users and groups control panel. @sneridagh [#479](https://github.com/plone/aurora/issues/479)
- Added acceptance tests for the order of the rules of a folder, and for the list of content rules on a phone. @sneridagh [#638](https://github.com/plone/aurora/issues/638)

## 1.0.0-alpha.27 (2026-12-24)

### Feature

- Added the Undo control panel at `@@controlpanel/undo`, with the screen of `@plone/controlpanels`. Its driver calls the new `@transactions` resource route, which runs the plone.restapi driver on the server. @giulio-red-turtle [#535](https://github.com/plone/aurora/issues/535)

### Internal

- Moved what connects the screens of `@plone/controlpanels` to Aurora (router, translations and toasts) to `ControlPanelScreens`, and the calls to resource routes to `helpers/resourceRequest.ts`, so the content types and Undo control panels share them. @giulio-red-turtle [#535](https://github.com/plone/aurora/issues/535)

## 1.0.0-alpha.26 (2026-12-24)

### Feature

- Rebuilt the "Links and references" view (`@@links-to-item`): the breadcrumbs, and a section for each kind of relation, with a table of the content that links to the item or references it, its review state and its type. The toolbar has a back button, and the document title names the view. @ilariamassa96 @sneridagh [#488](https://github.com/plone/aurora/issues/488)
- Added the "URL Management" control panel (`@@controlpanel/aliases`) as in Volto: it lists the alternative URLs of the site in a paginated table, filters them by path, origin and creation date, and adds, edits, removes and bulk uploads them from a CSV file. @ilariamassa96 @sneridagh [#515](https://github.com/plone/aurora/issues/515)
- Applied the `schemaEnhancer` of a block and of its selected variation in the block settings, and validated the fields they add. @sneridagh [#571](https://github.com/plone/aurora/issues/571)
- Added a rich text widget to the content form, for the `richtext` widget and the `Rich Text` factory, such as the text of the `plone.richtext` behavior. It edits paragraphs, headings, lists, links, and bold and italic text with the text editor of `@plone/plate`, and warns when the HTML has formatting that the editor does not support. @ericof [#600](https://github.com/plone/aurora/issues/600)
- Added a "Skip the first" field to the query widget, for the `offset` of a listing. The count of matching items leaves out the results that the offset skips. @ericof [#611](https://github.com/plone/aurora/issues/611)
- The select widget shows the default of a field that has no value yet, and leaves out the empty option with `noValueOption: false`, as in Volto. The "Variation" field of the block settings uses both. @sneridagh [#613](https://github.com/plone/aurora/issues/613)
- Added a button that opens the list of keyboard shortcuts to the bottom of the sidebar when the title, a text block, or nothing is selected. @sneridagh 
- Every block has settings in the sidebar, Plate.js blocks such as paragraphs too, in the same order: the block's name, its own settings, then its Layout section (width, alignment and size) and its Appearance section (Theme), always open. Their fields leave the fieldsets of the block's schema, such as the image's width, alignment and size. Added the `themeColorSwatch` widget, for a form that lists the Theme of a block. @sneridagh 

### Bugfix

- Fixed the edit form sending the whole content item on every save. It now sends only the fields that changed. A change in a block still sends the whole `blocks` field, because the backend replaces it as a whole. @sneridagh [#365](https://github.com/plone/aurora/issues/365)
- Fixed the content form showing a Layout tab with the raw `blocks` and `blocks_layout` fields. @chaudhary0093 [#558](https://github.com/plone/aurora/issues/558)

### Internal

- Added an acceptance test for the schema enhancers of Plone and native Plate blocks. @sneridagh [#571](https://github.com/plone/aurora/issues/571)
- The image widget now reads a relation value with the shared `getRelationTarget` helper of `@plone/helpers`, and shows no image for an empty relation list. @sneridagh [#603](https://github.com/plone/aurora/issues/603)
- Added an acceptance test for the video block, and adapted the ones of the maps and listing blocks to their new placeholders. @sneridagh 
- Pinned the image sources in the "Edit form with the block settings sidebar" visual test, so the nightly visual regression run no longer depends on which `srcset` candidate Chromium shows. @sneridagh 

## 1.0.0-alpha.25 (2026-12-10)

### Feature

- The add, edit and translate routes render the new `AddForm`, `EditForm` and `TranslateForm` components, and a project can replace each of them per content type by registering a component under the same name, with the type as its dependency. `AddForm` takes `initialValues`, the field values a new item starts with. The forms and `ContentForm` have Storybook stories. When the server refuses a save with a conflict (409), the add, edit and translate actions return its message to the form, which shows it and keeps what the author typed. @ericof [#569](https://github.com/plone/aurora/issues/569)
- The editor of a new item places the cursor where `config.blocks.initialBlocksFocus` says for its content type: in the first node of that type, or in the first Plone block with that `@type`. Without an entry, the cursor stays where it was. @ericof [#591](https://github.com/plone/aurora/issues/591)
- The add, edit and translate forms of a content type without blocks, such as File, show only its fields: no blocks editor, no Blocks and Content switch, and no block settings sidebar. A new item or translation of such a type gets no `blocks` and `blocks_layout`. @ericof [#598](https://github.com/plone/aurora/issues/598)

### Bugfix

- The object browser reads the content type icons from the registry through `getContentIcon` of `@plone/helpers`, so the icons that add-ons register show there too. @ericof [#589](https://github.com/plone/aurora/issues/589)

## 1.0.0-alpha.24 (2026-12-06)

### Feature

- A new item, or an item without a document, starts with the blocks of its content type: the `main` region of the `blocks` default in the type's schema, or else the type's Plate document in `config.blocks.initialBlocks`, before the title and empty paragraph. @ericof [#560](https://github.com/plone/aurora/issues/560)
- A new Listing block can start from a ready query: the items inside its page, the latest news, or the upcoming events. Only the ones the site can run are offered. @sneridagh 
- Added `allowExternals` to the object browser widget, as in Volto: with a single selection, a URL can be typed instead of browsing. A URL of the site selects that item with its metadata, and any other URL an external link. The `placeholder` variant shows the picker of an empty block placeholder, like the image block's. @sneridagh 
- Moved the query search out of the Querystring widget into the `useQuerystringResults` hook, registered as the `default` `useQuerystringResults` utility for the live preview of listing blocks, and chose the control of a criterion value by its operator: several values for "Matches any of", stored as a list as Volto does, or one value. @nileshgulia1 
- Polished the block settings sidebar to match the Quanta mocks: it is 360px wide with 30px padding, the block name shows as its title, the first fieldset shows its fields without a title or panel, and the other fieldsets fold below a rule. @sneridagh 
- Redesigned the Querystring widget for the narrow block settings sidebar: each criterion is a card with its own labels and remove button, the description sits under the label, and the fields line up with the rest of the form. Its texts are now translated. @sneridagh 
- The Query field of the Listing block reads as a summary: each criterion is one line with the titles of its values, and opens to be changed, one at a time. The depth is set in the path criterion, the order and the number of items have their own groups, and the field counts the items the query finds, live. @sneridagh 
- The block editor shows its notifications, such as "Panel deleted" with an Undo action, with the CMS UI's toasts. @Humanaice 
- The block settings in the sidebar render the `settingsActions` of the selected block, and the CMS UI registers the `fetchContentItem` utility, which looks up an item of the site with its metadata. @sneridagh 
- The preview image of a page is picked, uploaded and shown with the image widget of the image block. @sneridagh 
- The settings of the accordion, its panels and the blocks inside them show in the sidebar. A block inside an accordion shows the levels above it, its position in the panel, and only the settings that apply there; for example, an image doesn't offer size or alignment. The sidebar now finds the Plone block that holds the selection when it's nested, instead of the top-level block. @Humanaice 
- The sidebar shows Move up, Move down and Delete below the settings of a block inside an accordion panel. @Humanaice 

### Bugfix

- Fixed relation fields that pick one item with the object browser, such as the `image` and `link` modes of Volto's widget: they select one item, show the item they store, and save it as one item instead of a list, which the backend refused. @sneridagh 
- Fixed the image widget, such as the preview image field, cropping or stretching the image: it shows the whole image in its proportions, at most 320 pixels high, and its box fits around it. @sneridagh 
- Fixed the object browser widget keeping an item's old title when only its title changed outside the widget. @sneridagh 
- Fixed the object browser's resource route dropping a `path.depth` of `0`. @sneridagh 
- The Query field of the Listing block now takes the value each operator needs: two dates for "Between dates", a number of days for "Within last" and the other relative dates, and typed values for a list without a vocabulary. @sneridagh 

### Internal

- Updated the `CopyButton` snapshots for the inline `display` style of `Icon`. @sneridagh [#532](https://github.com/plone/aurora/issues/532)
- Added an acceptance test for the proportions of an image uploaded with the image block's upload button. @sneridagh 
- The block sidebar resolves the settings of blocks inside a container with `getBlockConfig` from `@plone/plate`. @Humanaice 
- The sidebar uses the shared block settings header, actions and settings target of `@plone/plate`. @Humanaice 

## 1.0.0-alpha.23 (2026-12-03)

### Bugfix

- Declare the dependencies on the other `@plone/*` packages as caret ranges (`workspace:^`), not exact versions: a project that installs a newer release of one of them no longer gets two copies of it, such as two configuration registries of `@plone/registry`. @sneridagh 

## 1.0.0-alpha.22 (2026-12-03)

### Feature

- Linked the site icons, the `apple-touch-icon` and the web app manifest with `iconLinks` from `@plone/layout`, so that add-ons can override the icons with their `public` folder. @sneridagh 

### Bugfix

- Used `ToolbarBackButton` from `@plone/layout` for the back button in the toolbar of the control panel and content type routes. @giuliaghisini [#533](https://github.com/plone/aurora/issues/533)

### Internal

- Set `--quanta-icon-size` as a runtime CSS custom property, and stopped importing `@plone/icons/icons.css`: `Icon` needs no stylesheet anymore. @sneridagh 
- The CMSUI's `cmsui.css` no longer re-declares the token contract's colour roles and container widths on `:root`, so the contract's defaults apply. Its own slate lines, fills and muted text, the chart colours and the dark values stay, with zero specificity. @Humanaice 
- The block width acceptance test reads the container widths from `.content-area`, where a theme can set them, instead of `:root`. @sneridagh 

## 1.0.0-alpha.21 (2026-12-01)

### Feature

- Protected the `@@edit` view with the `edit` action, like Volto: users who cannot modify the item get an Unauthorized page. @sneridagh 

### Internal

- Fixed the Storybook: it generates the classes of the Quanta components and icons again. @sneridagh 

## 1.0.0-alpha.20 (2026-12-01)

### Feature

- Changed the site overview to show the version of the `@plone/aurora` framework as Plone Aurora, and a project's own app on its own line. @sneridagh 

### Bugfix

- Fixed the React warning "Encountered a script tag while rendering React component" when navigating between the public UI, the CMS UI and the contents view. @sneridagh 

### Internal

- Mask the version numbers in the control panels overview visual test, so a release doesn't break its baseline. @sneridagh 
- Removed `../icons/src/svg.d.ts` from the TypeScript configuration: the `*.svg?react` declaration comes from `@plone/types`. @sneridagh 
- Removed the `@source` entries with paths into `node_modules`, which only worked in the workspace: the registry adds them now. @sneridagh 
- Replaced the imports from the app with `@plone/react-router/context`, `@plone/react-router`, `@plone/types` and `@plone/registry/styles/*`, so the package no longer depends on being inside the Plone Aurora monorepo. @sneridagh 
- Typed the control panel icon maps with `SVGReactComponent` from `@plone/types`. @sneridagh 

## 1.0.0-alpha.19 (2026-11-22)

### Feature

- Reworked the editor's header: a breadcrumb trail ending with the edited item, and a segmented Blocks and Metadata switch. The Metadata view shows the title as it is typed, and its fieldsets as tabs that can be swiped on phones, with a dot on the tabs of fieldsets with errors. @sneridagh 

### Bugfix

- Fixed the editor's sidebar on phones: it starts closed, and opens with the toolbar's settings button as a panel over the bottom of the page, which a swipe down, its handle or Escape closes. A collapsed sidebar no longer leaves a strip on the right. @sneridagh 

## 1.0.0-alpha.18 (2026-11-21)

### Feature

- Made a list of all the installed Aurora add-ons below the version information in the control panel, respecting the proposed UI design. @silviubogan [#366](https://github.com/plone/aurora/issues/366)
- Add the Behaviors tab to the content types control panel. It reads and saves a type's behaviors through `@controlpanels/dexterity-types`, and takes the behavior metadata of add-ons from `config.settings.behaviorMetadata`. @sneridagh 
- Add the Fields tab to the content types control panel, which reads and saves a type's schema through `@types`. @sneridagh 
- Add the content type page to the content types control panel, with its Settings tab: name, description and what can be added inside. Moving between its tabs keeps unsaved changes; leaving asks first. @sneridagh 
- Add the content types control panel at `/@@controlpanel/content-types`: list, add and delete types. The old `/@@controlpanel/dexterity-types` URLs redirect to it. @sneridagh 
- Added the Plone upgrade control panel at `@@controlpanel/plone-upgrade`, which runs the site upgrade through the `@upgrade` endpoint, and linked it from a highlighted System card in the site setup. @sneridagh 
- Change the site default workflow in the content types control panel through `POST @workflows`, when the backend has it. @sneridagh 
- The content types control panel shows workflow states in the colors of `config.settings.workflowStateColors`. @sneridagh 
- Use `@content-types`, `@behaviors` and `@workflows` in the content types control panel when the backend has them (plone/plone.restapi#2061), and today's endpoints otherwise. With them, a type's settings include where it can be added, visibility, comments and versioning, behaviors keep their order and preview the edit form, types can be copied, and the Workflow tab shows and changes a type's workflow. The control panel's routes ask the backend which services it has, at most once a minute. @sneridagh 

### Internal

- The content types control panel passes react-i18next's `t` to `@plone/controlpanels`, which now uses i18next's placeholders. @sneridagh 
- The content types control panel's resource routes call `@plone/controlpanels`' plone.restapi driver on the server, instead of translating plone.restapi's payloads themselves. @sneridagh 

## 1.0.0-alpha.17 (2026-11-18)

### Breaking

- The editor now reads and writes the page body in the `main` region, with `"@type": "plate"`, instead of the `__somersault__` block. The `@blocks-schema` document docs are now registered under `plate`. @sneridagh [#379](https://github.com/plone/aurora/issues/379)
- Moved the site setup and control panel views from `/controlpanel` to `/@@controlpanel`, following the `@@` convention for views. Add-ons that register their own control panel route, like `controlpanel/my-settings`, must use `@@controlpanel/my-settings`. @sneridagh [#429](https://github.com/plone/aurora/issues/429)

### Feature

- Add a control panel to search and manage the site's add-ons at `/@@controlpanel/addons`. @redram404, @veyxos, @richardbenedikt 
- Redesigned the empty image widget placeholder after the Quanta design: a round image badge, "Add your image" title, round browse and upload buttons, and a URL field with a submit arrow. @sneridagh 
- The `@blocks-schema` endpoint announces the `plone.plate` document model in `document_model`, so that clients such as the Plone MCP server can tell Plate-based content from the `plone.blocks` model of Volto. It only lists the elements of that document model, and accepts a `type` query parameter for new content of that type. @sneridagh 

### Bugfix

- Read the version of the app for the site overview from `@plone/registry/app-info` instead of importing the Aurora app's `package.json`, so it works in any app. @sneridagh 

### Internal

- Removed the unused `test-layout` route. @sneridagh 

## 1.0.0-alpha.16 (2026-11-06)

### Feature

- Add `@@translate` route to create a translation of a content item. The form is pre-filled with the source content, and saving creates the translation in the target language root folder, linked to the source in the same request. @nils-pzr 
- Add the `object` and `object_list` widgets. `object_list` edits a list of objects described by a JSON schema, as Volto's widget of the same name does, with the same value. It has two layouts: `accordion`, which edits each item in place, and `table`, which shows the columns you choose and edits each item in a dialog. Items reorder by drag and drop, with the mouse, touch, or keyboard, or with their menu. The form validates the fields of each item with the item schema: a failed submit opens the first item with errors, and marks the rows of the items with errors. @sneridagh 
- Gave the control panel forms a clear header, even spacing between fields, and their fieldsets as titled sections when there is more than one. Saving a control panel goes back to the site setup, and the toolbar shows Save before Back, as in the edit form. @sneridagh 
- Redesigned the site setup page (`/controlpanel`): control panels are lists of rows with an icon and a short description, in the order the backend sends them, with a field to find a setting, and a sidebar shows the site details and the versions it runs on, with a button to copy them. Add-ons can add icons in `config.settings.controlPanelsIcons` and descriptions as `cmsui.controlpanelDescriptions.<id>` translations. Links to control panels Aurora does not have yet are gone. @sneridagh 
- Used the `description`, `icon` and `group_id` that `plone.restapi` 10.2.0 sends for each control panel, when it sends them: the backend description wins over the translated one, the icon name maps to an icon in the new `config.settings.controlPanelsIconNames` before the icon by id, and the group title is translated by its id from `cmsui.controlpanelGroups.<group_id>`. @sneridagh 

### Bugfix

- Point the add/edit form cancel control at the content path instead of a missing @id, so Close leaves the form. @aryan7081 

## 1.0.0-alpha.15 (2026-10-30)

### Bugfix

- Added `data-locale` with the interface language to `<html>`, so the client starts in the language the server detected. @sneridagh [#354](https://github.com/plone/aurora/issues/354)

## 1.0.0-alpha.14 (2026-10-30)

### Feature

- Added the password reset flow at `/passwordreset`, the URL Plone's reset email links to: request a reset link, then set a new password with the token. @InteraktivPreuss [#48](https://github.com/plone/aurora/issues/48)

## 1.0.0-alpha.13 (2026-10-29)

### Breaking

- All schema-driven forms render their fields through the new `SchemaFieldsets` component and the `field.SchemaField` field component (`field.Quanta` is kept as a deprecated alias). Widgets now receive the widget contract built from the field schema: `invalid` and a joined `errorMessage` instead of `error`, the schema `default` as `defaultValue` instead of the current value, the raw schema as `schema`, and no forced placeholder. Schema keys the form understands, such as `type`, `title` and `factory`, are no longer passed as widget props; any other schema key is still passed as a widget option. @sneridagh 
- The content form, the control panels and the block settings now keep their values in a form store from `@plone/helpers` (`useFormStore`, `FormProvider`) instead of TanStack Form plus a Jotai atom. Removed `useAppForm`, the `formAtom` registry utility and `routes/atoms` (`formAtom`, `blockAtomFamily`, `useFormFieldValue`): read and write the current form with `useFormContext`, `useFieldValue` and `useSetFieldValue` from `@plone/helpers` instead. The settings sidebar toggle and the sidebar now share the same state. @sneridagh 

### Feature

- Passed `onBlur`, normalized validation errors (`errors` and `errorMessage`) and the caller's `label` to form widgets, and typed `BooleanWidget` with the shared `FormWidgetProps`. @sneridagh [#97](https://github.com/plone/aurora/issues/97)
- Add content history, URL management, links and references, rules, and translation management routes for the toolbar More menu. @sneridagh 
- Add personal information and language preference pages and show personal tools outside content editing. @sneridagh 
- Added the `@blocks-schema` endpoint, which describes the elements and blocks to build a page with, with their docs, variations and schemas, as JSON or Markdown, for authenticated users and agents. @sneridagh 
- Added the `TextareaWidget` (registered for `textarea`, e.g. the summary), `DateWidget` (registered for `date`, an ISO date string) and the `align`, `size` and `width` widget adapters around the Quanta pickers. All of them follow the widget contract, and show the required and invalid state. @sneridagh 
- Added the core widgets for the fields with choices or a vocabulary (`SelectWidget`, now the choices widget), lists (`ArrayWidget`), numbers (`NumberWidget`), files (`FileWidget`), email addresses, passwords, and URLs, and the `@vocabulary` resource route that loads the terms of a vocabulary. A widget registered for a vocabulary now takes precedence over the choices widget. @sneridagh 
- Control panels can now be saved. @sneridagh 
- Schema-driven forms validate their fields. Required fields must not be empty, and the validators registered as `validator` utilities run on the fields they match (by `fieldType`, `widget`, `format`, `behaviorName` + `fieldName`, or `blockType` + `fieldName`), so add-ons can plug in their own. Ported the Volto validators (lengths, patterns, email, URL, numbers, list sizes, unique items, event date range). An invalid save shows the errors on their fields and focuses the first one; validation errors returned by the server are shown on their fields too. The default widget and the date and time widget are now adapters (`TextWidget`, `DateTimeWidget`) that show the required and invalid state. @sneridagh 
- The `@plone/components` components are rendered from the component registry with `config.getComponent`, so add-ons can override them. @pnicolli 
- The `@search`, `@breadcrumbs`, `@objectBrowserWidget`, `@queryStringOptions` and `@createContent` resource routes no longer get the content loaded by the root middleware, so each object browser navigation makes two backend requests instead of five. @sneridagh 
- The widget registry checks registered widgets against the widget contract at compile time (`@plone/cmsui` declares `FormWidgetProps` in `WidgetPropsMap`). Added the `describeWidgetContract` test helper (`@plone/cmsui/testing/widgetContract`), which every core widget runs. `ObjectBrowserWidget` is typed with the widget contract. @sneridagh 
- Widgets learn where the form is from the new `useWidgetContext` (`mode`, `path`, `containerPath`), provided by the content form, the control panels and, through the content form, the block settings, instead of reading the edit route's data or the URL. The object browser follows its field's value, the recurrence widget reads its own `value`, and the image widget can store the picked image's details in sibling fields with the `extraFields` widget option. The object browser listing returns no items, instead of an error page, for a path the API rejects. @sneridagh 

### Bugfix

- Fixed the add form of an Image (and of any type with an image field) crashing on its Content tab: the image widget guessed its location from the URL, and asked the object browser for `/@@add`. @sneridagh [#163](https://github.com/plone/aurora/issues/163)
- Fixed control panels looping forever or showing stale values when opening a second panel, by giving each form its own store and remounting the add and edit forms per item. @sneridagh [#244](https://github.com/plone/aurora/issues/244)
- Cleared the `ObjectBrowserWidgetBody` focus timeout when the component unmounts. @sneridagh 
- Fixed boolean fields not showing their label and value by adding a `BooleanWidget` adapter for the Quanta `Checkbox`. @sneridagh 
- Fixed the back and save toolbar buttons in the control panel routes, which did nothing when pressed. @sneridagh 
- Fixed the block editor re-rendering on every keystroke, and made the link toolbar and the recurrence widget subscribe only to the form fields they read. @sneridagh 
- Fixed the file and image fields, such as the image of an Image or the lead image of a News Item: they now upload the file with `FileWidget`, instead of storing an image URL that the content API cannot save. @sneridagh 
- Fixed the login form so you can sign in again after a failed attempt without reloading the page. @sneridagh 
- Fixed the object browser failing for a folder that does not exist: it now shows an empty listing. @sneridagh 
- Fixed the recurrence modal crashing the edit form when the event ends on days 1 to 9 of a month, because the default "until" date was not a valid ISO date. @sneridagh 
- Fixed widget resolution: each lookup step now only searches its own category, and an unknown `widget` name no longer stops the lookup before choices, vocabulary, factory and type. @sneridagh 
- Registered the `@querystringSearch` route, so the Querystring widget results preview no longer gets a 404. @sneridagh 
- The login action returns the editor to the page the login link was pressed on (the `return_url` the header's login link sends) instead of always to the site root. A `return_url` that is not a path on this site falls back to the site root. @mpalomaki 
- The query string widget's "Reverse order" toggle uses Quanta's `Switch`, instead of the one from `@plone/components`. @sneridagh 

### Internal

- Moved the `SidebarPlugin` and `LinkKit` editor plugins to `config/plate-editor.ts`, so they reach the page editor through the add-on modules loader. @sneridagh 
- Moved the recurrence modal's form to the form store from `@plone/helpers`, and removed the `@tanstack/react-form` dependency. @sneridagh 
- Removed the test, spec, and story `exclude` entries from `tsconfig.json` that never matched any file, documenting that `check:ts` type-checks them. @sneridagh 
- The CMS UI Storybook translates the components' texts in English, instead of showing the translation keys. @sneridagh 
- The CMS UI layout links the `/@layers.css` stylesheet, and the object browser resets its fetcher through `/@reset-fetcher`, following the resource route naming convention. @sneridagh 
- The CMS UI styles import the Quanta palette from `@plone/quanta`, instead of getting it from `@plone/components`' basic theme. @pnicolli 
- The content form uses the composition API of Quanta's `Tabs`. @sneridagh 
- The date widgets convert Plone's ISO strings to the date values of the Quanta date controls, with the new helpers in `helpers/dates`. Removed the `minValue` prop from the recurrence interval and day of the month fields, which had no effect. @sneridagh 
- The object browser's modal uses React Aria Components' `Modal` directly, instead of the one from `@plone/components`. @pnicolli 
- Updated React Aria Components to 1.22, and moved all React Aria packages and `tailwindcss-react-aria-components` into the pnpm catalog. @sneridagh 
- Wait for hydration in the sharing acceptance tests that toggle a checkbox, so they no longer fail against the dev frontend. @sneridagh 
- `ArrayWidget` uses Quanta's `MultiSelect`. @sneridagh 

### Documentation

- Documented how to convert Plone's ISO dates and date-times to React Aria date values and back, with the date helpers. @sneridagh 

## 1.0.0-alpha.12 (2026-10-06)

### Breaking

- Removed the `cmsui` cascade layer. Tailwind is now loaded with a plain import, so its reset lands in `base`, its theme variables in `theme` and its utilities in `utilities`. Add-ons that targeted the `cmsui` layer must move their styles to one of the declared layers. @sneridagh [#199](https://github.com/plone/aurora/issues/199)

### Feature

- Added the `content-area` class to the block editor, so themes' content tokens declared on `.content-area` also apply to the blocks in the editor. @sneridagh [#199](https://github.com/plone/aurora/issues/199)

## 1.0.0-alpha.11 (2026-10-03)

### Internal

- Added visual regression tests for the CMS chrome: login, add and edit forms, block settings sidebar, sharing and control panels. @sneridagh [#199](https://github.com/plone/aurora/issues/199)
- Import icons from `@plone/icons`. Import Quanta components from `@plone/quanta`. @pnicolli
  Scan `@plone/icons` for Tailwind classes, so every icon size utility is generated. @pnicolli
  Load the base icon styles from `@plone/icons`. @pnicolli 
- The `release` scripts now take the GitHub token from `gh auth token` when `GITHUB_TOKEN` is not set, and run `towncrier` with `uvx` instead of `pipx`. @sneridagh 

## 1.0.0-alpha.10 (2026-10-01)

### Feature

- Passed the `react-i18next` `t` and current language to the Plate block editor for its translations. @sneridagh 

## 1.0.0-alpha.9 (2026-09-29)

### Internal

- Covered Heading 2 to Heading 6 in the block width acceptance test for headings created with markdown shortcuts. @sneridagh 

## 1.0.0-alpha.8 (2026-09-29)

### Feature

- Added the `@@sharing` route to manage local roles: searchable user/group listing, editable role checkboxes and inherit toggle. @jmevissen [#29](https://github.com/plone/aurora/issues/29)

### Bugfix

- Fixed editing an existing link from the link toolbar (Browse or Edit link search) so it keeps the link text and only updates its target. @sneridagh 

### Internal

- Added acceptance test coverage for Maps block. @cihanandac 
- Upgraded `platejs`, `@platejs/floating`, and `@platejs/link` to 52.x to align with `@plone/plate`. @sneridagh 
- Upgraded `platejs`, `@platejs/floating`, and `@platejs/link` to 53.x and configured link autolink and markdown `inputRules`. Added acceptance tests for markdown shortcuts and blockquotes. @sneridagh 

## 1.0.0-alpha.7 (2026-09-21)

### Bugfix

- Fixed aurora version check in VersionOverview. @sneridagh 

### Internal

- Updated package repository metadata and towncrier issue links from `plone/volto` to `plone/aurora`. @sneridagh 

## 1.0.0-alpha.6 (2026-09-16)

### Feature

- Block schema fields can now declare an `onChangeSideEffects(value, nextData)` function to patch other fields when they change; the block settings form applies these patches centrally. @sneridagh @TimoBroeskamp 

### Bugfix

- The image widget now forwards `image_field` and `image_scales` from the object browser selection, so image blocks can render responsive image scales. @sneridagh @TimoBroeskamp 

## 1.0.0-alpha.5 (2026-09-05)

### Feature

- Switched login page from Volto style to Plone style.
  Added option to display site logo in login page. @arybakov05 [#24](https://github.com/plone/volto/issues/24)

### Internal

- Adapted routes to React Router v8's renamed loader/action context fields and `meta()` match shape. @sneridagh 
- Added `vite.extend.js` and a dependency audit path to pre-bundle CMS UI runtime dependencies, reducing dev server startup reloads. @arybakov05 
- Declared the catalog-managed i18next version as a peer dependency to keep react-i18next instances unified. @sneridagh 
- Drop the duplicated `LegacyLinkPlugin` from the BlockEditor link kit; legacy Slate fragments pasted from a legacy volto-slate editor are now normalized by `@plone/plate`'s paste boundary instead. @sneridagh 

## 1.0.0-alpha.4 (2026-07-02)

### Breaking

- Refactored the `Content` type to properly match the basic Plone types and allow TypeScript to narrow this type automatically. @pnicolli 

### Feature

- Added German translations. @arybakov05 [#6653](https://github.com/plone/volto/issues/6653)
- Implement login view according to Volto Quanta UI. @arybakov05 [#6656](https://github.com/plone/volto/issues/6656)
- Added querystringWidget for seven @nileshgulia1 [#8007](https://github.com/plone/volto/issues/8007)
- Integrate links with ObjectBrowser. @sneridagh [#8246](https://github.com/plone/volto/issues/8246)
- Added recurrence widget. @sabrina-bongiovanni 

### Bugfix

- Renamed `quanta-lemmon` color to `quanta-lemon`. @arybakov05 [#6656](https://github.com/plone/volto/issues/6656)
- Fix several issues in the Object Browser widget: single selection mode now behaves correctly, clicking a non-folder item no longer attempts navigation, the maximum selection limit is ignored in single mode, and the API for specifying which item attributes to return has been renamed for consistency across the codebase. @iFlameing 
- Fix the sidebar to take 100% vertical space. @frapell 
- Fix toolbar cancel button navigating to site root instead of current content page. @iFlameing 
- Fixed Somersault editor sidebar state when navigating registry-backed Plone blocks and switching edited content. @sneridagh 

### Internal

- Unify Makefile files across the packages. @ionlizarazu 
- Update to storybook 10. @sneridagh 
- Updated CMS UI route imports and typecheck setup to use the `@plone/aurora` app alias. @sneridagh 
- Updated the CMS UI layout loader to read content and locale from route context. @pnicolli 

## 1.0.0-alpha.3 (2026-05-07)

### Bugfix

- Fixed flakey tests. @sneridagh [#8160](https://github.com/plone/volto/issues/8160)

### Internal

- Added AGENTS.md file. @pnicolli 
- Added acceptance coverage for add-view title placeholder alignment and fast title typing to guard the somersault title block sync behavior. 
- Aligned CMSUI's local TypeScript project and test typing setup with the monorepo-wide typecheck cleanup. 
- Moved `tailwindcss-react-aria-components` into CMSUI runtime dependencies so published installs include the Tailwind React Aria plugin they use. @sneridagh 
- Switched CMSUI's local `@testing-library/jest-dom` dev dependency to the shared catalog entry during the monorepo dependency cleanup. 

## 1.0.0-alpha.2 (2026-04-16)

### Breaking

- Removed Cypress support.
  Added Playwright support. Move all existing Cypress tests to Playwright. @sneridagh [#7827](https://github.com/plone/volto/issues/7827)
- Remove resident TextField in CMSUI (former quanta one), use @plone/components one instead. @sneridagh [#8015](https://github.com/plone/volto/issues/8015)
- Refactored and re-thinked blockWidth feature. @sneridagh [#8053](https://github.com/plone/volto/issues/8053)
- Fixed inconsistent use of username argument instead of login in the login API client. @sneridagh [#8112](https://github.com/plone/volto/issues/8112)

### Feature

- Added the left toolbar @pnicolli [#6649](https://github.com/plone/volto/issues/6649)
- Added blocks editor layout with tabs @pnicolli [#7355](https://github.com/plone/volto/issues/7355)
- Somersault editor support. @sneridagh [#7921](https://github.com/plone/volto/issues/7921)
- Refactored runtime migrations to match the somersault editor, reorganize server config files. Fixed tests. @sneridagh [#8021](https://github.com/plone/volto/issues/8021)
- Add an always shown placeholder for the title if empty. @sneridagh [#8057](https://github.com/plone/volto/issues/8057)
- Moved the initialize client to the middleware from the config. @sneridagh [#8108](https://github.com/plone/volto/issues/8108)
- Added `@@add` view @pnicolli 
- Moved basic data fetching to a middleware to allow all loaders and actions to use it @pnicolli 
- Set the cookie expiration date equal to the token expiration date after login @pnicolli 

### Bugfix

- Fixed hydration problems with the `@@edit` view. @sneridagh [#8018](https://github.com/plone/volto/issues/8018)
- Fixed SOMERSAULT_KEY constant, it is centralized now. @sneridagh [#8078](https://github.com/plone/volto/issues/8078)
- Normalize client login arguments to follow all non-get argument shape, nesting them under a data argument. @sneridagh [#8111](https://github.com/plone/volto/issues/8111)

### Internal

- Adapt CMSUI routes to the updated `@plone/client` path argument names for control panel and type loading. @sneridagh 
- Updated packages configuration for vite 8. @pnicolli 

## 1.0.0-alpha.1 (2025-12-23)

### Feature

- Added `--color-brand` since it's used by some libraries (platejs). @sneridagh [#7393](https://github.com/plone/volto/issues/7393)
- Renamed main.css -> publicui.css for placing the publicui CSS in add-ons. @sneridagh [#7426](https://github.com/plone/volto/issues/7426)
- Added ESlint Tailwind plugin for prettifying and wrapping up the classNames in components.
  Amended components classNames by applying the plugin. @sneridagh [#7434](https://github.com/plone/volto/issues/7434)
- Blocks helpers (move up/move down/delete) preliminary styled, wired and working. @sneridagh [#7549](https://github.com/plone/volto/issues/7549)

### Bugfix

- Get `/layers.css` always from the root. @sneridagh [#7490](https://github.com/plone/volto/issues/7490)

### Internal

- Remove unused imports present, due to missing rule in ESlint. @sneridagh [#7395.1](https://github.com/plone/volto/issues/7395.1)
- Fixed unused vars linting rule. Fixed all code that violated this rule. @sneridagh [#7395.2](https://github.com/plone/volto/issues/7395.2)
- Linting for remaining TW classNames under callees due to missconfiguration. @sneridagh [#7467](https://github.com/plone/volto/issues/7467)
- Added basic story for `ObjectBrowserWidget`. @sneridagh [#7469](https://github.com/plone/volto/issues/7469)
- Use a single folder for autogenerated files. @pnicolli 

## 1.0.0-alpha.0 (2025-09-29)

### Feature

- Add controlpanel overview and schema driven control panels. @ksuess [#6657](https://github.com/plone/volto/issues/6657)
- Initial implementation of `@plone/cmsui`. @sneridagh [#6797](https://github.com/plone/volto/issues/6797)
- Added i18n support for projects and add-ons @pnicolli [#6866](https://github.com/plone/volto/issues/6866)
- Updated root loader usage and removed the index route since it is now in the `@plone/publicui` add-on @pnicolli [#6896](https://github.com/plone/volto/issues/6896)
- Unified the `quanta` app into the `seven` app. @pnicolli [#6902](https://github.com/plone/volto/issues/6902)
- Added login and a basic edit form @pnicolli [#6906](https://github.com/plone/volto/issues/6906)
- Better route definition, add common layout in @plone/cmsui routes. @sneridagh [#6908](https://github.com/plone/volto/issues/6908)
- Modify Cypress tests to use a centralized configuration in `@plone/tooling`. @sneridagh [#6944](https://github.com/plone/volto/issues/6944)
- Added logout route. @pnicolli [#6972](https://github.com/plone/volto/issues/6972)
- Added Storybook CMSUI. @sneridagh [#6977](https://github.com/plone/volto/issues/6977)
- Added Quanta TextField component. @sneridagh [#6977](https://github.com/plone/volto/issues/6977)
- Added Quanta styling to login route. @sneridagh [#6977](https://github.com/plone/volto/issues/6977)
- Initial implementation of the edit form.
  It uses Tanstack Form as form library.
  Added the `Field` component used when generating forms from schemas.
  Used `jotai` for keeping a global form value and a way to surgically update the global form values. @sneridagh [#6999](https://github.com/plone/volto/issues/6999)
- Use `useFetcher` for sending the full form as JSON. @sneridagh [#7118](https://github.com/plone/volto/issues/7118)
- Add DateTimePicker and DateField to widget configuration. @rboixaderg [#7131](https://github.com/plone/volto/issues/7131)
- Update widget registration and getting widgets from config with new methods. @deodorhunter [#7141](https://github.com/plone/volto/issues/7141)
- Added a @search route as a helper for widgets. @pnicolli [#7143](https://github.com/plone/volto/issues/7143)
- Added SizeWidget to widget configuration. @rboixaderg [#7150](https://github.com/plone/volto/issues/7150)
- Added object browser widget. @deodorhunter [#7201](https://github.com/plone/volto/issues/7201)
- Separated publicui and cmsui styles. @pnicolli [#7225](https://github.com/plone/volto/issues/7225)
- First wireframe implementation of the Block Editor, focusing on performance. @sneridagh [#7228](https://github.com/plone/volto/issues/7228)
- Register widgets using `registerWidget`. @deodorhunter @sneridagh [#7257](https://github.com/plone/volto/issues/7257)
- Updated widget config registration to reflect new API. @deodorhunter [#7334](https://github.com/plone/volto/issues/7334)
- Improved block editor, support for `@plone/plate`. @sneridagh [#7346](https://github.com/plone/volto/issues/7346)

### Bugfix

- Correct size of the button in login form. @sneridagh [#7040](https://github.com/plone/volto/issues/7040)
- unify and fix the sidebar collapse functionality. @ionlizarazu [#7126](https://github.com/plone/volto/issues/7126)
- Bring back missing toolbar-top. @sneridagh [#7298](https://github.com/plone/volto/issues/7298)
- Fixed the load of the default layers ensuring they are on top, using a React 19 managed `<link>`. @sneridagh [#7365](https://github.com/plone/volto/issues/7365)

### Internal

- Unify Tailwind versions. @sneridagh [#6899](https://github.com/plone/volto/issues/6899)
- Added vitest config to not fail if no test is present. @sneridagh [#6916](https://github.com/plone/volto/issues/6916)
- Moved auth helpers to the react-router package. @pnicolli [#7134](https://github.com/plone/volto/issues/7134)
- Adapt import to the rearrangement of the @plone/components package structure. @sneridagh [#7185](https://github.com/plone/volto/issues/7185)
- Upgrade to Storybook 9. @sneridagh [#7371](https://github.com/plone/volto/issues/7371)
- Remove circular dependency on layout<->blocks. @sneridagh [#7372](https://github.com/plone/volto/issues/7372)
- Adjust peer dependencies and engine. @sneridagh

## 1.0.0 (unreleased)
