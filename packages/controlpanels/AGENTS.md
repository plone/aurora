# AGENTS.md

This file applies only to `packages/controlpanels` and its subdirectories.

## What This Package Is

- `@plone/controlpanels` holds the control panels that need their own screens, starting with the content types control panel (plone/aurora#269).
- **The same screens run in Plone Aurora and in Volto, unchanged.** Every rule below follows from that, and `docs/conceptual-guides/packages-for-volto-and-aurora.md` explains the pattern, which `@plone/plate` follows too.
- The generic, schema-driven control panel form stays in `@plone/cmsui`.

> [!WARNING]
> This package is experimental. Breaking changes may occur without notice.

## Package Model

- `src/provider/`: `ControlPanelsProvider` connects the screens to the app: its router (`navigate`, `useHref`, through the react-aria-components `RouterProvider`), its translations (`t`, react-i18next's shape, as in `@plone/plate`) and its notifications (`notify`).
- `src/shared/`: what every control panel uses. `useDriverData` (loads from a driver and drops answers that arrive out of order), `useDebouncedValue` (searches), `useMediaQuery` (small screens), `useToastOffset` (keeps the toasts above a bar at the bottom), `settleAll` (limited concurrency, one at a time per key, failures collected, no retries), and in `restapi/` the plone.restapi helpers: `RestApiRequest`, `errorMessage`, `wrapRequest`, `withQuery`, and `detectRestApi`, the one backend detection whose `RestApiBackend` each panel's capabilities derive from.
- `src/content-types/`: the content types control panel.
  - `types.ts`: the data model the screens show and edit. It is not a backend payload.
  - `driver.tsx`: the `ContentTypesDriver` interface, its `capabilities`, and `ContentTypesDriverProvider`.
  - `mock/`: `createMockDriver()` and its fixtures, captured from a real site.
  - `workflow/`: pure workflow logic, such as `suggestStateMapping` and `stateColor`.
- `src/content-rules/`: the content rules control panel, with the same layout.
  - `RulesList` and `RulePage` are the control panel, and `PlaceRulesPage` shows the rules of one folder, for the app's page of a folder's rules.
  - `restapi/createRestApiContentRulesDriver.ts` works around what plone.restapi does with a partial change, among others. The comments there say why each step is needed.
  - `status.ts` says why a rule can't run, and `events.ts` has the texts of Plone's events.
- `src/undo/`: the Undo control panel, built the same way: `types.ts`, `driver.tsx` (`UndoDriver`, which needs no capabilities yet), `mock/` and `restapi/`.
- `src/users-groups/`: the users and groups control panel (plone/aurora#479). `types.ts`, `driver.tsx` (`UsersGroupsDriver`, capabilities), `paths.ts`, `messages.ts`; pure rules in `roles.ts` (direct and inherited roles, `rolePatch`), `groupGraph.ts` (nested groups, loops) and `permissions.ts` (Manager and Site Administrator rules, self-lockout and the last Manager: usability only, Plone enforces); `viewer.ts` reads the viewer again, and the site's Managers for Plone's own `admin`, the only one who could remove the last of them; `restapi/` the plone.restapi mapping; `mock/`; `components/`: `UsersGroupsPanel` (header and one tab per section), `UsersList`, `RoleBadge`, `UserSheet` (opens over the list from the URL's `id`; keeps only the edits that differ from what's saved, with the pure form rules in `userForm.ts`), `AddUserDialog` and `DeleteUserDialog`; and the same for groups: `GroupsList`, `GroupSheet` (properties and roles with Save, form rules in `groupForm.ts`; members at once), `AddGroupDialog` and `DeleteGroupDialog`. What both sheets share is in `SheetParts`. What the lists share is in `ListParts`. A disabled control always says why in visible text next to it (`LockedReason`), never only in a tooltip. A value a table row shows besides its item goes in `dependencies` of `TableBody`, or the row keeps the old one. `bulk.ts` plans a change to several users or groups (whom to leave out, and why) and runs it; `BulkActions` has its bar, dialogs and outcome notice. `MembershipMatrix` is the Memberships tab: `matrix.ts` has its filters, columns and rules, `useMembershipChanges` saves each cell at once, one change at a time per group, and `PermissionGrid` draws any rows and columns of checkboxes, with `PermissionList` in its place on a small screen. `CsvImportDialog` imports users: `csv.ts` reads and writes CSV, and `csvImport.ts` plans the import (what is wrong with a row, and what is left out of it, e.g. the inherited roles of an exported file) and writes the file for the driver, which adds the groups after the users. The app passes the `viewer` and the `id`. `stories/memoryNavigation.ts` is an app's router in memory, for tests and stories.
- Everything public is exported from `src/index.ts`.
- Like the other add-on packages, it ships its TypeScript source: the app that uses it (Aurora with Vite, Volto with Babel) compiles it.
- Its `build` script (`build-css.mjs`) only compiles `dist/controlpanels.css`, the stylesheet for apps without Tailwind, such as Volto. `make build-deps` at the root runs it, so packing the package or checking it outside the workspace needs no extra step.

## Dependency Rules

- Allowed runtime dependencies: `react`, `react-aria-components`, `react-aria` (its own dependency, for what it doesn't re-export), `@plone/quanta`, `@plone/icons` (Quanta depends on it already), `@plone/helpers`, `@plone/registry`, `jotai`.
- Never import `react-router`, an i18n library (`react-i18next`, `react-intl`), `@plone/client`, `@plone/cmsui`, `@plone/components` or any other framework package.
- `src/dependencies.test.ts` fails when `package.json` or a source file breaks these rules. Update its allow list only with a reason that holds for Volto too.
- Peer dependencies stay at `react` `^16.8.0 || ^17.0.0 || ^18.0.0 || ^19.0.0`.

## Editing Rules

- Components get their data from a driver and their app services from the provider. They never fetch, route or translate by themselves.
- Code that more than one control panel needs goes in `src/shared/`. `src/shared/` never imports from a control panel's folder, and control panels don't import from each other (`src/dependencies.test.ts` checks the first).
- Text goes through `useTranslate()` with messages declared by `defineMessages`, with ids under `controlpanels.`. Placeholders use i18next's double braces: `{{count}}`.
- After adding or changing messages, run `pnpm i18n` to update `src/locales/en/common.json`, and add the other languages' translations when you can.
- Anything a backend may not support sits behind a capability. Hide it or disable it with an explanation when the capability is off, and cover both cases in stories.
- Style with Quanta components and Tailwind classes only. Don't assume a CSS reset: Volto has none of Tailwind's.
- Every new component needs a Storybook story using the mock driver, under `Control panels/…`.
- Roles are never patched without `rolePatch`, and group roles never saved without `groupRolesToSave`: plone.restapi would turn inherited roles into direct ones.
- Add unit tests for pure logic and for the mock driver. Flows across routes are tested with Playwright in the app that wires them (cmsui for Aurora).

## Validation

```sh
pnpm --filter @plone/controlpanels test --run
pnpm --filter @plone/controlpanels check:ts
pnpm --filter @plone/controlpanels build
```
