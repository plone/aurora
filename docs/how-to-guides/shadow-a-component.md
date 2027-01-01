---
myst:
  html_meta:
    "description": "How to shadow a component or module in Plone Aurora"
    "property=og:description": "How to shadow a component or module in Plone Aurora"
    "property=og:title": "Shadow a component or module in Plone Aurora"
    "keywords": "Plone Aurora, shadow, override, component, frontend"
---

# Shadow a component or module

Component or module shadowing allows you to override a component from an existing package in a clean and structured way, without directly modifying third-party code.
This technique is particularly useful for customizing the behavior or appearance of specific components in Plone Aurora or any add-ons.

Vite first finds the file that an import leads to.
If an add-on has a shadow for that file, Vite uses the shadow instead.
It doesn't matter how the import is written.

To shadow a component, perform the following tasks.

-   Locate the component you want to override or shadow.
-   Replicate the component's original file structure inside a {file}`customizations` folder in your add-on.


## File structure for shadowing

To shadow components, you must follow a file structure pattern.

Assume the component you want to shadow is located at {file}`node_modules/@plone/layout/components/Logo/Logo.svg`.

You'll need to replicate this structure under {file}`customizations` as shown.

```
customizations/
└── @plone/
    └── layout/
        └── components/
            └── Logo/
                └── Logo.svg
```

```{tip}
Use absolute imports in your shadowed modules to avoid resolution issues.
```

The path is the one inside the package.
If the package keeps its code in a {file}`src` folder, you can leave out {file}`src`.
A script can be shadowed by another kind of script, for example a {file}`.jsx` file by a {file}`.tsx` file.

You can shadow JavaScript, TypeScript, JSON, and image files.


## Wrap the original

A shadow can import the file that it replaces.
It then gets the original, so you can extend a component without copying it.

```tsx
// customizations/@plone/layout/slots/Logo/Logo.tsx
import type { ComponentProps } from 'react';
import Original from '@plone/layout/slots/Logo/Logo';

const Logo = (props: ComponentProps<typeof Original>) => (
  <div className="framed">
    <Original {...props} />
  </div>
);

export default Logo;
```

Import the file itself, not the entry of the package, such as `@plone/layout`.
The entry leads to your shadow again.

If several add-ons shadow the same file, the add-on that is loaded last wins.
When that shadow imports the original, it gets the shadow of the add-on before it.


## Shadow a package that isn't an add-on

You can shadow any installed package that is published as ES modules, not only registered add-ons.
Add the package to the `dependencies` of your add-on if your shadow imports from it.


## Shadows without effect

Plone Aurora shows a warning when it starts, or builds, for each file in {file}`customizations` that has no effect.
This happens in the following cases.

-   The package isn't installed.
-   The package has no such file.
    It may have moved in a new version.
-   The package is compiled, such as `@plone/components`.
    Its source files aren't used by the app.
-   The package is a CommonJS package.


## Limitations

-   Route modules can't be shadowed.
    Register your own route for the same path instead.
-   Files that a style sheet imports can't be shadowed.
-   If you create the {file}`customizations` folder while the development server runs, restart the server.
    After that, it notices new and deleted shadows.


## Summary

-   Mirror the original file path in the {file}`customizations` folder.
-   Prefer a shadow that wraps the original to a copy of it.
-   Keep your shadowed components up to date with upstream changes.
