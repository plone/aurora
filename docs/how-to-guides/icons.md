---
myst:
  html_meta:
    "description": "Use the Plone Aurora icon system to combine Quanta icons with your own SVGs."
    "property=og:description": "Use the Plone Aurora icon system to combine Quanta icons with your own SVGs."
    "property=og:title": "Use the icon system in Plone Aurora"
    "keywords": "Plone Aurora, @plone/icons, icons, Quanta, SVG, SVGR, guide"
---

# Icon system

This guide shows how to import icons, customize them, and decide when to use the pre-built React wrappers.

Plone Aurora ships with an icon pipeline via `@plone/icons`.
This system is SVG-based, so you can mix its Quanta design system icons with any custom SVGs that you add to your project.

```{tip}
Every icon you import is just a React component.
That means it accepts props, can be composed, and follows the same accessibility rules as any other JSX element.
```

## Setup

Icons need no setup, no stylesheet and no Tailwind.
The `Icon` component sets the icon's size, its fill and `pointer-events="none"` as SVG attributes, so icons work in any theme, including a public UI theme without Tailwind.
The icon takes the color of the surrounding text.

Each `size` is a multiple of the `--quanta-icon-size` CSS custom property, `0.25rem` by default: `sm` is 5 times that, or 20px.
To change the sizes in your theme, set `--quanta-icon-size` to scale all of them, or `--quanta-icon-size-<size>`, such as `--quanta-icon-size-sm`, to change one.
Any CSS rule or class, such as Tailwind's `size-5`, also overrides the size of an icon.

Icons are `inline-block`, even where a CSS reset such as Tailwind's preflight makes every `svg` a block.
`Icon` sets `display: var(--quanta-icon-display, inline-block)` as an inline style.
To change the display of an icon, set `--quanta-icon-display` from any CSS rule.
A Tailwind display utility such as `hidden` doesn't override the inline style: use `[--quanta-icon-display:none]` or `hidden!` instead.

## Add custom SVG icons

Plone Aurora uses [{abbr}`SVGR (SVG to React)`](https://react-svgr.com/) through a custom Vite plugin to transform SVG files into React components at build time.

To add a custom icon, perform the following steps.

1.  Drop an SVG file anywhere inside your add-on, such as {file}`./my-icon.svg`.
1.  Import it as if it were a React component using the `?react` query parameter.
1.  Render it, passing props such as `aria-label`, `size`, or `color`.

The following code example shows the last two steps.

```{code-block} tsx
:caption: {file}`apps/aurora/app/components/MyComponent.tsx`

import MyIcon from './my-icon.svg?react';

const MyComponent = () => {
  return <MyIcon aria-label="My Icon" size="sm" color="--color-quanta-daiquiri" />;
};
```

```{note}
Under the hood, the SVGR plugin gets the SVG, optimizes it, and transforms it into a React component.
Please note the `?react` query parameter in the import statement, which tells Vite to apply the SVGR transformation and return a React component.
```

```{note}
TypeScript knows these components without any setup.
`@plone/types` declares the `*.svg?react` modules, with the props of the `Icon` component, and your add-on loads it as soon as it imports a type from a Plone package, such as the `ConfigType` of its `install` function.
If your add-on imports no type from a Plone package, add `import '@plone/types';` to a {file}`types.d.ts` file in it.
```

### Icon props

The following code example shows how to add various props to custom icons.

```ts
export interface IconProps extends DOMProps, AriaLabelingProps {
  /**
   * A screen reader only label for the Icon.
   */
  'aria-label'?: string;
  /**
   * Size of Icon (changes based on scale).
   */
  size?: '2xs' | 'xs' | 'sm' | 'base' | 'lg' | 'xl' | '2xl' | '3xl';
  /**
   * Indicates whether the element is exposed to an accessibility API.
   */
  'aria-hidden'?: boolean | 'false' | 'true';
  /**
   * Color of the Icon. It can be a HEX color or a CSS custom property.
   */
  color?: string;
  /**
   * Custom class name to apply to the icon.
   */
  className?: string;
  style?: React.CSSProperties;
}
```

### Accessibility tips

-   Supply `aria-label` when the icon communicates meaning, for example, an action icon on a button.
-   Add `aria-hidden="true"` when the icon is decorative, so screen readers skip it.
-   Prefer semantic colors tied to CSS custom properties, so icons adapt to theming.

## Import Quanta SVG icons

`@plone/icons` bundles the Quanta icon set as raw SVG files under the `@plone/icons/svg` import path.
These icons go through the same {abbr}`SVGR (SVG to React)` transformation as your custom SVGs.

The following code example shows how to import the trash can icon from the Quanta icon set.

```tsx
import TrashSVG from '@plone/icons/svg/bin.svg?react';

const MyComponent = () => (
  <TrashSVG aria-label="Delete" size="lg" color="--color-quanta-wine" />
);
```

## Use the pre-built icon components

There's a version of the Quanta icons already wrapped as React components and ready to use.
They have been pre-built and are available under the `@plone/icons` import path.

The following code example shows how to use these pre-built components.

```tsx
import { AddIcon } from '@plone/icons';

const MyComponent = () => {
  return <AddIcon aria-label="Add" size="lg" color="--color-quanta-sapphire" />;
};
```

```{note}
These pre-built components are equivalent to importing the SVGs directly, but they are bundled JavaScript modules.
- Use them when the SVGR Vite plugin is not available, for example in Storybook, Jest, or non-Vite frameworks, such as Next.js.
- When developing `@plone/icons` itself, prefer these pre-built modules because the package build pipeline has no awareness of your app's Vite configuration.
```

## Define an icon for a content type

The registry defines icons for content types under `config.settings.contentIcons`.
To change an existing icon or to define an icon for a custom content type, refer to the following code example:

```tsx
import type { ConfigType } from '@plone/registry';
import SomeIcon from 'my/addon/icons/someicon.svg?react';

export default function install(config: ConfigType) {
  // Rest of your configuration goes here
  
  config.settings.contentIcons = {
    ...config.settings.contentIcons,
    MyContentType: SomeIcon,
  }
  
  // or here...
  
  return config;
}
```

To set the icon of a content type together with the rest of its configuration, use `config.setContentType` with its `icon` field, as {doc}`/how-to-guides/configure-a-content-type` shows.
