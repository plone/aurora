---
myst:
  html_meta:
    "description": "Use Tailwind CSS utilities and shadcn components in a Plone Aurora add-on, with colors that follow the theme."
    "property=og:description": "Use Tailwind CSS utilities and shadcn components in a Plone Aurora add-on, with colors that follow the theme."
    "property=og:title": "Add Tailwind CSS to your add-on"
    "keywords": "Plone Aurora, add-on, Tailwind CSS, shadcn, theme, tokens"
---

# Add Tailwind CSS to your add-on

This guide shows you how to use Tailwind CSS utilities in a Plone Aurora add-on.
It assumes you have already set up a basic add-on structure using the {term}`cookieplone` generator.
If you don't have an add-on scaffold, follow {doc}`../get-started/create-package` before you continue.

(add-tailwind-install-label)=

## Install Tailwind CSS

Install Tailwind CSS in your add-on by running the following command from the root of your project.

```shell
pnpm --filter <add-on-name> add tailwindcss
```

This adds `tailwindcss` to the add-on's `dependencies`.
Keep it there, not in `devDependencies`: it tells `@plone/registry` that Tailwind must scan your add-on.
The registry also reads `peerDependencies`, for packages that ship compiled CSS too.
It scans the code files only, and leaves out tests, stories, and `acceptance` folders.
{doc}`../conceptual-guides/add-on-styles-loader` explains how it builds the stylesheets.

(add-tailwind-stylesheet-label)=

## Create `styles/publicui.css` file

Create a {file}`styles` folder in your add-on's directory, with a {file}`publicui.css` file in it.

```shell
mkdir packages/<add-on-name>/styles
touch packages/<add-on-name>/styles/publicui.css
```

The loader adds the add-on to the Public UI's stylesheet with this file.
What goes in it depends on whether a Tailwind theme is already loaded.

- **With a Tailwind theme, such as Agave.**
  Leave the file empty, or put your own extensions in it, as shown in {ref}`add-tailwind-extend-label`.
  The theme already loads Tailwind.
  Do not import Tailwind again.
- **When your add-on is the theme and replaces Agave.**
  Import the Tailwind entry of `@plone/theming` at the top of the file.

  ```css
  /* packages/<add-on-name>/styles/publicui.css */
  @import '@plone/theming/styles/tailwind.css';
  ```

  Only one stylesheet in the Public UI imports it.

The loader scans your add-on only when the Public UI's stylesheet imports Tailwind.
Without Tailwind in that stylesheet, your utility classes generate no CSS.

In the CMSUI, `@plone/cmsui` always loads Tailwind.
An add-on with a {file}`styles/cmsui.css` file gets its classes scanned there too.

(add-tailwind-theme-colors-label)=

## Use the theme's colors

Use the utilities that map the token contract of `@plone/theming`, such as `bg-primary`, `text-muted-foreground`, or `border-border`.
They read the theme's values where the component renders.
The same component then follows each skin, and the header, footer, cards, and callouts, which have colors of their own.

```tsx
const Notice = ({ title, children }) => (
  <aside className="rounded-md border border-border bg-muted p-4">
    <h2 className="font-semibold text-foreground">{title}</h2>
    <p className="text-muted-foreground">{children}</p>
    <a className="text-brand underline" href="/contact">
      Contact us
    </a>
  </aside>
);
```

Tailwind's own palette, such as `bg-blue-500`, ignores the theme.
Use it only for colors that must stay the same in every theme.
{doc}`../reference/theme-tokens-in-tailwind` lists every mapped token and its utilities.

(add-tailwind-extend-label)=

## Add colors and utilities of your own

Map a token of your add-on to a Tailwind color with `@theme inline` in {file}`styles/publicui.css`.
Set the token's values with the theme's other values, as {doc}`style-blocks-in-a-theme` shows.

```css
/* packages/<add-on-name>/styles/publicui.css */
@theme inline {
  --color-highlight: var(--highlight);
  --color-highlight-foreground: var(--highlight-foreground);
}

@utility stripes {
  background-image: repeating-linear-gradient(
    -45deg,
    var(--brand) 0 10px,
    transparent 10px 20px
  );
}
```

Your components can then use `bg-highlight`, `text-highlight-foreground`, and `stripes`.

Use `@theme inline`, not `@theme`.
With `inline`, the utility reads `var(--highlight)` on the element.
It then follows the skin and the surface.
With `@theme`, Tailwind declares the value once, on the root element.

Do not declare custom properties whose names Tailwind owns, such as `--radius-lg` or `--tracking-tight`, outside `@theme`.
Tailwind's utilities read them, and your value would change every `rounded-lg` or `tracking-tight` inside the element.
{ref}`theme-tokens-in-tailwind-names-label` lists those names.

(add-tailwind-shadcn-label)=

## Add shadcn components

Components that the [shadcn CLI](https://ui.shadcn.com/docs/cli) generates read the same role tokens, such as `--primary` and `--muted`.
They follow the theme with no change.

Generate them on [React Aria Components](https://react-aria.adobe.com/), the library that Aurora's own components use.
shadcn calls it the `aria` base.
It's what `shadcn init --base aria` sets up, and it's recorded in the `style` of {file}`components.json`, such as `aria-nova`.
The other bases, Radix and Base UI, work with the theme too, but they add a second component library to your app.

Create a {file}`components.json` file at the root of your add-on, instead of running `shadcn init`.
Set `style` to an `aria-` style, point `tailwind.css` at your {file}`styles/publicui.css`, and leave `tailwind.config` empty.

```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "aria-nova",
  "rsc": false,
  "tsx": true,
  "tailwind": {
    "config": "",
    "css": "styles/publicui.css",
    "baseColor": "neutral",
    "cssVariables": true,
    "prefix": ""
  },
  "aliases": {
    "components": "@plone/<add-on-name>/components",
    "ui": "@plone/<add-on-name>/components/ui",
    "lib": "@plone/<add-on-name>/lib",
    "utils": "@plone/<add-on-name>/lib/utils",
    "hooks": "@plone/<add-on-name>/hooks"
  },
  "iconLibrary": "lucide"
}
```

The CLI resolves those aliases through your add-on's {file}`tsconfig.json`.
Add a matching path to it.

```json
{
  "compilerOptions": {
    "paths": {
      "@plone/<add-on-name>/*": ["./*"]
    }
  }
}
```

Then add components from the add-on's folder.
The CLI reads the base from the `style`, so it installs the React Aria version of each component.

```shell
cd packages/<add-on-name>
pnpm dlx shadcn@latest add button card badge
```

Review what the CLI changed before you commit it.

- Run `pnpm exec eslint --fix` and `pnpm prettier:fix` on the new files.
  The generated code doesn't follow the repository's lint rules.
- The CLI adds `react-aria-components` to your {file}`package.json`.
  In the Aurora workspace, set its version to `catalog:`, so your add-on uses the same version as Aurora.
- Aurora's Tailwind entry already loads the `tailwindcss-react-aria-components` plugin.
  Your components can use its state variants, such as `pressed:` and `selected:`.
- Remove any `:root` or `.dark` block the CLI writes into your CSS.
  Those blocks override the theme's values.
  Set the values in the theme instead, on `.app-slot, .content-area`.

In the Public UI, overlays such as popovers, dialogs, menus, and tooltips render inside `.app-slot`.
They take the theme's values like the rest of the page.

(add-tailwind-sources-label)=

## How Tailwind finds your classes

The {file}`styles/publicui.css` file makes `@plone/registry` add your add-on to the Tailwind sources of the Public UI, even when it's empty.
The registry adds them only when one of the Public UI's stylesheets imports `tailwindcss`.
That stylesheet is the theme's, such as Agave's, or yours when your add-on is the theme.
If your add-on has components for the CMSUI, also create a {file}`styles/cmsui.css` file.

The registry also adds the dependencies of your add-on that use Tailwind, such as `@plone/quanta`.
So don't add `@source` entries with paths into {file}`node_modules` to your stylesheets: these paths only work with the layout of the packages in your workspace, and break in an app that installs your add-on from npm.
{ref}`tailwind-sources` explains how the registry finds them.
