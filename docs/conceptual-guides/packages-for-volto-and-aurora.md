---
myst:
  html_meta:
    "description": "How to build a package that works in both Plone Aurora and Volto"
    "property=og:description": "How to build a package that works in both Plone Aurora and Volto"
    "property=og:title": "Packages for Volto and Plone Aurora"
    "keywords": "Plone Aurora, Volto, add-ons, packages, i18n, styles, driver"
---

# Packages for Volto and Plone Aurora

Some packages are meant to run unchanged in both Plone Aurora and Volto.
`@plone/plate`, the editor, works in Volto through the volto-plate add-on.
`@plone/controlpanels` has control panels with screens of their own, such as content types, and users and groups.
Its content types control panel works in Volto core.

The two apps differ in almost everything a UI touches: routing, translations, data fetching, styles and build.
A package works in both when it touches none of them directly, and each app connects it to its own.
This guide describes how.

## The packages that both apps are built on

`@plone/types`, `@plone/registry`, `@plone/components` and `@plone/quanta` are developed and released in the Plone Aurora repository.
From version 20, Volto installs them from npm, instead of having its own copies.

What only one of the apps uses can be in them, but a change must not break the other app.
The "Volto compatibility" workflow checks it on each pull request that changes them: it puts the packages in a clone of Volto, and runs Volto's type check, unit tests and production build.
To run the same locally, from the root of the repository:

```shell
make build-deps
git clone --depth 1 --branch volto20 https://github.com/plone/volto.git ../volto-check
pnpm check:volto ../volto-check
```

The rest of this guide is about the packages that have a user interface, such as the editor.

## Keep the package free of either framework

The package never imports an app's framework: no `react-router`, no i18n library (`react-i18next`, `react-intl`), no `@plone/client`, `@plone/cmsui`, `@plone/components` or Volto modules.
It builds on React, React Aria Components, `@plone/quanta` and `@plone/helpers`, which work in both.

Write the rule down, and enforce it.
`@plone/controlpanels` lists its allowed dependencies in its {file}`AGENTS.md`, reports the usual offenders with ESLint's `no-restricted-imports`, and has a test, {file}`src/dependencies.test.ts`, that fails when {file}`package.json` or a source file uses anything else.

## Get app services from a provider

Whatever the package needs from the app, it gets from a provider that the app renders around it.
`ControlPanelsProvider` takes:

`navigate` and `useHref`
:   The app's router, passed to React Aria Components' `RouterProvider`, so links navigate without reloading the page.

`t`
:   Translations. See [](#translations).

`notify`
:   Notifications. Aurora shows its toasts, Volto its `Toast`.

`useBlocker`
:   Holding back navigation while there are unsaved changes. Aurora passes React Router's `useBlocker`, Volto a hook on `history.block`.

Each has a default, so the screens also run without an app, such as in Storybook and tests.

(plate-host-label)=

### What the Plate editor takes from its host

`@plone/plate` follows the same pattern.
`PlateEditor` takes what it needs from the app as props, all optional, and keeps the app's own part in `PlateHostContext`, which the editor's components read with `usePlateHost()`.
A plain `PlateEditor`, such as in Storybook, works without any of them.

`t`, `language`, and `contentLanguage`
:   Translations, the language of the interface, and the language of the page. See [](#translations) and {ref}`plate-host-content-language-label`.

`notify` and `toaster`
:   Notifications.

`settingsContainer`
:   A function that returns the element where block settings render, such as the app's sidebar.
    Without it, settings open in a popover next to the block.

`observeInsets`
:   Tells the editor how far the app's own panels reach over the page, so the editor's popovers keep clear of them.
    The toolbar of a table cell uses it: it opens over the cell, and moves aside from a toolbar, a navigation panel, or a sidebar that would cover it.
    Without it, popovers only keep clear of the edges of the window.

`observeInsets` has the following signature.

```ts
type HostInsets = { left: number; right: number };

type ObserveInsets = (onChange: (insets: HostInsets) => void) => () => void;
```

`left` and `right` are the widths, in pixels, that the app's panels cover from the left and the right edge of the window.

The editor calls the function when a popover that needs the insets opens.
The app then does the following.

1.  It calls `onChange` with the current insets at once.
2.  It calls `onChange` again whenever a panel opens, closes, or changes its width.
3.  It returns a function that stops observing.
    The editor calls it when the popover closes, and the app doesn't call `onChange` after that.

Pass a stable function: one defined outside of the component, or memoized with `useCallback`.
With a new function on every render, the editor stops and starts observing each time the app renders while a popover is open.

The following example reports a toolbar on the left and a sidebar on the right.

```tsx
import { PlateEditor, type HostInsets } from '@plone/plate/components/editor';

const observeInsets = (onChange: (insets: HostInsets) => void) => {
  const toolbar = document.querySelector('#toolbar');
  const sidebar = document.querySelector('#sidebar');
  const report = () =>
    onChange({
      left: toolbar?.getBoundingClientRect().right ?? 0,
      right: sidebar
        ? window.innerWidth - sidebar.getBoundingClientRect().left
        : 0,
    });

  report();
  const observer = new ResizeObserver(report);
  if (toolbar) observer.observe(toolbar);
  if (sidebar) observer.observe(sidebar);
  window.addEventListener('resize', report);

  return () => {
    observer.disconnect();
    window.removeEventListener('resize', report);
  };
};

<PlateEditor observeInsets={observeInsets} {...props} />;
```

(plate-host-content-language-label)=

### The content language of the Plate editor

`PlateEditor` and `PlateRenderer` take a `contentLanguage` prop: the language of the page, or the default language of the site for a page without one.
Table calculations and the sorting of tables read and write numbers in its notation, and the note of a calculation about skipped cells is written in it.
It isn't `language`, the language of the interface.
Without it, the content language is English.

An app that renders `PlateEditor` or `PlateRenderer` itself passes it.
`@plone/helpers` has what it needs for that.

`getContentLanguage(language, site)`
:   The content language of a page.
    `language` is the `language` field of the content: a token, such as `de`, or an object with a `token`.
    `site` is the site's data, the `@site` service of plone.restapi, of which it reads `plone.default_language`.
    It returns the page's language, or the default language of the site for a page without one, or `undefined` when neither is known.

`useLoadLanguage(i18n, language)`
:   Loads the texts of `language` and doesn't wait for them.
    It returns nothing.
    It's for a read-only view, which shows the stored page and only writes a text in the content language later, when a reader filters a table.

`useLoadedLanguage(i18n, language)`
:   Loads the texts of `language` and says when they are there.
    It returns `LANGUAGE_NOT_LOADED`, which `@plone/helpers` exports, until the first language is loaded, and then `language`.
    When `language` changes later, it keeps returning the one before until the new one is loaded.
    It's for the editor, which writes the note when it is created, so the app renders the editor only once the hook returns a language.

Both hooks take the i18next instance, such as `i18n` of react-i18next's `useTranslation()`, and call its `loadLanguages`.
They are needed because the editor asks `t` for the note with i18next's `lng` option, and i18next answers in its fallback language for a language it hasn't loaded.
A language of the interface, a language without texts, and an `i18n` without `loadLanguages` count as loaded.
An app whose `t` isn't i18next's makes sure in its own way that `t` answers in the language given as `lng`.

Only a page with a table that calculates writes such a text.
`hasTableCalculation(value)`, of {file}`@plone/plate/components/editor/plugins/table/table-calc`, says whether a Plate value has a table whose footer row has a calculation, so a view loads the texts only then.

The following example is an editor.

```tsx
import {
  getContentLanguage,
  LANGUAGE_NOT_LOADED,
  useLoadedLanguage,
} from '@plone/helpers';
import { PlateEditor } from '@plone/plate/components/editor';
import { useTranslation } from 'react-i18next';

function Editor({ content, site, ...props }) {
  const { t, i18n } = useTranslation();
  const contentLanguage = useLoadedLanguage(
    i18n,
    getContentLanguage(content.language, site),
  );
  if (contentLanguage === LANGUAGE_NOT_LOADED) return null;

  return (
    <PlateEditor
      t={t}
      language={i18n.language}
      contentLanguage={contentLanguage}
      {...props}
    />
  );
}
```

The following example is a view.

```tsx
import { getContentLanguage, useLoadLanguage } from '@plone/helpers';
import { PlateRenderer } from '@plone/plate/components/editor';
import { hasTableCalculation } from '@plone/plate/components/editor/plugins/table/table-calc';
import { useTranslation } from 'react-i18next';

function View({ content, site, value, ...props }) {
  const { t, i18n } = useTranslation();
  const contentLanguage = getContentLanguage(content.language, site);
  useLoadLanguage(
    i18n,
    hasTableCalculation(value) ? contentLanguage : undefined,
  );

  return (
    <PlateRenderer
      t={t}
      language={i18n.language}
      contentLanguage={contentLanguage}
      value={value}
      {...props}
    />
  );
}
```

(plate-host-table-view-label)=

### Tables without sorting and filtering

In a read-only view, a table with a header row and at least two body rows has buttons that sort it, and a table with more than five body rows has a field that filters it.
A table with merged cells has neither.
`TableViewProvider`, of {file}`@plone/plate/components/editor/plugins/table/table-view-context`, switches both off for the renderers inside it, with `interactive={false}`.
The tables then show their rows in the stored order.

Use it where the stored order matters, such as a comparison of two versions of a page, and where nothing handles a click, such as a preview.

```tsx
import { PlateRenderer } from '@plone/plate/components/editor';
import { TableViewProvider } from '@plone/plate/components/editor/plugins/table/table-view-context';

<TableViewProvider interactive={false}>
  <PlateRenderer {...props} />
</TableViewProvider>;
```

Without the provider, tables are interactive.

## Get data from a driver

When the package reads and writes backend data, it doesn't call the backend itself.
It declares an interface, a driver, and each app passes one.
`@plone/controlpanels` has `ContentTypesDriver`:

- Aurora's driver calls Aurora's resource routes, which call plone.restapi on the server with the user's credentials.
- Volto's driver calls plone.restapi in the browser, through Volto's `Api`.
- Storybook and the unit tests use a mock driver, with fixtures from a real site, so the screens can be built before the backend has what they need.

The plone.restapi part is shared: `createRestApiDriver(request, backend)` takes the app's way to call plone.restapi.

A driver also says what its backend can do, with `capabilities`.
The screens hide or disable what the backend can't do yet, so they work with the released plone.restapi and gain features as new services land.
`detectRestApi` finds out which services the backend has.
It is shared by all the package's control panels: the app detects once and keeps the answer (Aurora for a minute per backend, Volto for the session), and each panel derives its capabilities from it.

(translations)=

## Translations

Both packages follow the same contract, which is react-i18next's.

- **The app passes a `t` function:** react-i18next's `t` as is, or an adapter with its shape, `t(key, { defaultValue, ...values })`.
  Apps on react-intl, such as Volto, adapt their `intl`: `@plone/controlpanels` exports `translationFromIntl(intl)` for it, and `PlateEditor` still takes an `intl` prop and adapts it itself.
- **Messages** have an id, namespaced by the package (`plate.…`, `controlpanels.…`), and their English text as the default.
  Placeholders use i18next's double braces: `{{count}}`.
  The adapter turns them into react-intl's `{count}`.
- **React escapes what it renders,** so the package should ask i18next not to escape the values too (`interpolation: { escapeValue: false }`), as `@plone/controlpanels` does. Otherwise a `/` in a value shows as `&#x2F;` in Aurora.
- **The translations ship in the package,** as i18next's `common` namespace: {file}`locales/<language>/common.json`, next to the package's `main` file.
  In `@plone/controlpanels`, the English catalog is generated from the code (`pnpm i18n`), and a test checks that the other languages only use known messages, with the same placeholders.

**In Plone Aurora,** the package is a registered add-on: it's a dependency of the app and listed in its {file}`registry.config.ts`, and it default-exports a function that applies its configuration, even if it only returns it.
The registry then merges its catalogs into the app's, and i18next loads them.

**In Volto,** the messages go into Volto's gettext catalogs.
volto-plate's {file}`scripts/plate-i18n.mjs` shows how: it generates a `defineMessages` file with every key of the package, so Volto's i18n extraction adds them to the {file}`.po` files, and fills their empty translations from the package's JSON catalogs.

## Styles

Plone Aurora's Tailwind setup scans the package's source.
For the registry to add it to the scanned sources, the package declares `tailwindcss` as an optional peer dependency, which Volto doesn't install:

```json
"peerDependencies": {
  "tailwindcss": "^4.0.0"
},
"peerDependenciesMeta": {
  "tailwindcss": { "optional": true }
}
```

Volto has no Tailwind, so the package ships compiled CSS for it.
`@plone/controlpanels` builds {file}`dist/controlpanels.css` with the Tailwind CLI, then a PostCSS step:

- **scopes every rule** to `:where(.plone-controlpanels)`, so it adds no specificity and styles nothing outside the package's screens, Tailwind's reset included,
- **removes the cascade layers**, since layered rules lose to any unlayered rule, like Semantic UI's.

`ControlPanelsScope` renders the scope around the screens, and renders popovers, dialogs and sheets inside it, through React Aria's `UNSAFE_PortalProvider`, so they're styled too.

## Shipping and building

The packages ship their TypeScript source, with no build step, like the other add-ons.
Aurora's Vite compiles them.
Volto's webpack has to compile them too, and their source dependencies, such as `@plone/helpers`: add them to Babel's includes and to the server bundle's allow list in {file}`razzle.config.js`.

## Dependencies on the registry

`@plone/registry` keeps the app's configuration in its module, so an app must have a single copy.
A package that uses it lists it as a peer dependency only, with a range that covers both apps (`^3.0.0 || ^4.0.0-alpha.0`: Volto is on 3, Aurora on 4), and as a workspace devDependency for its own tests.
As a regular dependency, an app on another version would get a second copy for the package, which would read an empty configuration.
React is a peer dependency too, for React 16.8 to 19.
