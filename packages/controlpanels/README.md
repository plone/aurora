# @plone/controlpanels

Control panel screens for Plone that run in both Plone Aurora and Volto.

It starts with the content types control panel: a list of types, and one page per type with its settings, workflow, fields, behaviors and default layout.
See [plone/aurora#269](https://github.com/plone/aurora/issues/269).

It also has the content rules control panel, which so far only Classic UI had.
See [Content rules](#content-rules).

> [!WARNING]
> This package is experimental. Breaking changes may occur without notice.

## How it works

The screens know nothing about the app they run in.

- `ControlPanelsProvider` connects them to the app's router, translations and notifications.
- A driver, such as `ContentTypesDriver`, reads and writes their data.
  Each app provides its own, and `createMockDriver()` serves stories and tests.
- A driver's `capabilities` say what its backend supports.
  The screens hide or disable whatever it can't do yet.

```tsx
import {
  ContentTypesDriverProvider,
  ControlPanelsProvider,
  createMockDriver,
} from '@plone/controlpanels';

const driver = createMockDriver();

export function App({ children }) {
  return (
    <ControlPanelsProvider navigate={navigate} t={t} notify={notify}>
      <ContentTypesDriverProvider driver={driver}>
        {children}
      </ContentTypesDriverProvider>
    </ControlPanelsProvider>
  );
}
```

## Content rules

A rule reads as a sentence, on one page: when it starts, if its conditions hold, then what it does, and where.
There are three screens:

- `RulesList`: every rule, with what it does, where, and why it can't run when that's the case.
- `RulePage`: a rule.
  Every change is saved at once.
- `PlaceRulesPage`: the rules of a folder, with the ones that reach it from the folders above.

`createRestApiContentRulesDriver(request)` is their driver for plone.restapi.
Aurora runs it on the server, and Volto can run it in the browser.

```tsx
<ControlPanelsProvider navigate={navigate} t={t} notify={notify}>
  <ContentRulesDriverProvider driver={createRestApiContentRulesDriver(request)}>
    <RulesList siteSetupHref="/controlpanel" />
  </ContentRulesDriverProvider>
</ControlPanelsProvider>
```

The screens link to `/controlpanel/content-rules`, and to `{path}/rules` for a folder.
Pass `basePath` and `placeHref` for other URLs.

plone.restapi can't turn all the rules of a site on or off yet, as Classic UI can.
A driver whose backend can sets the `siteSwitch` capability, and has `getSettings` and `updateSettings`: the list then shows the switch.

## The Undo control panel

`UndoControlPanel` lists the site's transactions, newest first, with filters by user, path and day, and undoes the selected ones after asking.
It reads and undoes them through an `UndoDriver`, which `UndoDriverProvider` passes:

- `createRestApiUndoDriver(request)` uses plone.restapi's `@transactions`, with the same `request` as `createRestApiDriver`.
- `createMockUndoDriver()` undoes like the ZODB does: the undo is saved as a new transaction, and undoing the same transaction again fails.
  Stories and tests use it, and so can anything that runs on a storage without undo, such as the DemoStorage of the acceptance tests.

```tsx
<ControlPanelsProvider navigate={navigate} t={t} notify={notify}>
  <UndoDriverProvider driver={driver}>
    <UndoControlPanel siteSetupHref="/controlpanel" />
  </UndoDriverProvider>
</ControlPanelsProvider>
```

Aurora runs the plone.restapi driver on the server, behind its `@transactions` resource route.
Volto can run it in the browser, with its `Api`:

```js
const api = new Api();
const driver = createRestApiUndoDriver((method, path, options) =>
  api[method](path, options),
);
```

The outcome of an undo goes to `notify`: Aurora shows it in a toast.
Dates follow the locale of React Aria's `I18nProvider`, or the browser's without one.

## Users and groups

`UsersGroupsPanel` is the whole control panel: the lists of users and groups with their sheets, and the memberships.
The app's URL says which part is open, and the app passes it on:

- `section`: `users`, `groups` or `memberships`.
- `id`: the user or group whose sheet is open.
- `viewer`: the logged-in user, with their roles and groups, also the ones through other groups.
  Get it before the panel mounts, and check `canAdminister(viewer)` first.
  `viewerFrom(user)` makes it from what the driver's `getUser` returns.

Pass `basePath` and `settingsHref` for other URLs than `/controlpanel/users-groups` and its settings form.

```tsx
const { backend } = await detectRestApi(request);
const driver = createUsersGroupsRestApiDriver(request, backend);

<ControlPanelsProvider navigate={navigate} t={t} notify={notify}>
  <UsersGroupsDriverProvider driver={driver}>
    <UsersGroupsPanel viewer={viewer} section="users" id={id} />
  </UsersGroupsDriverProvider>
</ControlPanelsProvider>;
```

`createUsersGroupsRestApiDriver` is the driver for plone.restapi.
Aurora runs it on the server, and Volto can run it in the browser.
`createUsersGroupsMockDriver()` is the one for stories and tests: it behaves like plone.restapi where the screens depend on it.

### Capabilities

For another backend, write your own `UsersGroupsDriver`.
Its `capabilities` say what the backend can do, and start from `NO_USERS_GROUPS_CAPABILITIES`:

| Capability          | What it turns on                                                                   |
| ------------------- | ---------------------------------------------------------------------------------- |
| `passwordReset`     | Emails with a link to choose a password, with `resetPassword` and `resetPasswords` |
| `setPassword`       | A password for a new user, in `createUser`                                         |
| `localRolesCleanup` | Deleting a user's local roles and personal folder with them                        |
| `nestedGroups`      | Groups as members of groups. They're always shown                                  |
| `exactRoles`        | The backend tells direct roles from inherited ones                                 |
| `csvExport`         | The export, with `exportUsersCsv`                                                  |
| `csvImport`         | The import, with `importUsersCsv`                                                  |

plone.restapi has them all but `exactRoles`.
Without it, a role that a user gets from a group may also be assigned to them directly, and nobody can tell.
The screens say so, keep such a role as it is, and show the roles in the memberships read-only.

### Permissions

The screens follow Plone's rules, to explain what someone can't do before they try: only Managers change Managers, and nobody locks themselves out.
These checks are only for usability.
The backend must enforce its own, because a request can come from anywhere.

## Workflow state colors

The screens show each workflow state in a color, for example in the badges of the Workflow tab.
A color is one of the six Quanta color families, so themes and dark mode style it: `gray`, `blue`, `teal`, `green`, `yellow` or `red`.

The color of a state is the first of these that applies:

1. **The site's configuration,** by state id: the `stateColors` of `ContentTypesDriverProvider`.
2. **The backend,** when the driver sets a `color` on the state. plone.restapi doesn't send one yet.
3. **The defaults,** by state id, for the states of the workflows Plone ships with (`DEFAULT_STATE_COLORS`):

   | State                   | Color    |
   | ----------------------- | -------- |
   | `private`               | `red`    |
   | `pending`               | `yellow` |
   | `published`, `external` | `green`  |
   | `visible`               | `teal`   |
   | `internally_published`  | `blue`   |
   | `internal`              | `gray`   |

4. **Who can see items in the state,** so the states of a new workflow get a meaningful color without any configuration: `green` when anyone can, `blue` when members can, and `gray` otherwise.

To give the states of a new workflow their own colors, or to change the colors of the core ones, pass `stateColors`, keyed by state id.
A state id means the same state in every workflow that has it, so `published` changes in all of them.

```tsx
<ContentTypesDriverProvider
  driver={driver}
  stateColors={{ in_print: 'teal', published: 'blue' }}
>
  {children}
</ContentTypesDriverProvider>
```

In Plone Aurora, set them in your add-on's configuration, and Aurora passes them on:

```ts
export default function install(config: ConfigType) {
  config.settings.workflowStateColors = {
    ...config.settings.workflowStateColors,
    in_print: 'teal',
  };
  return config;
}
```

Components get a state's color with `useStateColor()`, and code outside React with `stateColor(state, stateColors)`.

## Translations

The package follows `@plone/plate`'s i18n contract, which is react-i18next's: pass `t` to `ControlPanelsProvider`.
In Plone Aurora that's react-i18next's `t`, and the translations in `src/locales` load with the add-on, which Aurora registers.
Apps on react-intl, such as Volto, pass `translationFromIntl(intl)`, and keep the messages in their own catalogs: the keys are their react-intl message ids.

The English catalog, `src/locales/en/common.json`, is generated from the messages in the code: run `pnpm i18n` after changing them.
The test of the catalogs fails when it's outdated, or when a translation has unknown keys or placeholders.

## Styles in apps without Tailwind

Aurora's Tailwind setup scans this package's source, so it needs nothing else.
Apps without Tailwind, such as Volto, load the compiled stylesheet and wrap the screens in `ControlPanelsScope`:

```jsx
import '@plone/controlpanels/dist/controlpanels.css';
import { ControlPanelsScope } from '@plone/controlpanels';

<ControlPanelsScope>{/* the providers and a screen */}</ControlPanelsScope>;
```

The stylesheet has the classes of this package and of the Quanta components it renders, with Tailwind's reset.
Every rule is scoped to `.plone-controlpanels`, without adding to its specificity, so it styles nothing else on the page.
It has no cascade layers, so the app's own CSS can't win over it.
`ControlPanelsScope` also renders popovers, dialogs and sheets inside the scope.

`pnpm build` builds it, and so do `make build-deps` at the root of the repository and releases.

## Development

```sh
pnpm --filter @plone/controlpanels test
pnpm --filter @plone/controlpanels storybook
```
