# `@plone/icons`

[![NPM](https://img.shields.io/npm/v/@plone/icons.svg)](https://www.npmjs.com/package/@plone/icons)
[![Build Status](https://app.readthedocs.org/projects/plone-icons/badge/?version=latest)](https://plone-icons.readthedocs.io/latest/)

The Quanta icon set for Plone Aurora.

This package provides:

- the raw Quanta icons as SVG files
- a ready-to-use React component for each icon
- the `Icon` component that wraps an SVG and gives it consistent sizing, color and accessibility attributes
- the TypeScript declarations for `*.svg?react` imports
- `PloneSVGRVitePlugin`, a Vite plugin that turns an SVG file into a React component wrapped in `Icon`

It has no dependency on any other Plone package, so you can use it anywhere you need the icons.

## Storybook

You can browse every icon, and try the `Icon` component, in the Storybook:

https://plone-icons.readthedocs.io/latest/

## Installation

```shell
pnpm add @plone/icons
```

## Usage

### Icons as React components

Every icon is available as a React component named `<Name>Icon`.
They are regular components, so they don't need any extra bundler configuration.

```tsx
import { ChevronupIcon, ChevrondownIcon } from '@plone/icons';

const MyComponent = (props) => (
  <button aria-label="Unfold/Collapse">
    {props.isOpen ? <ChevronupIcon /> : <ChevrondownIcon />}
  </button>
);
```

You can pass any prop that the `Icon` component accepts:

```tsx
import { AddIcon } from '@plone/icons';

const MyComponent = () => <AddIcon size="xl" color="--quanta-sapphire" />;
```

The package is marked as side-effect free, so your bundler only includes the icons you import.

### The `Icon` component

`Icon` wraps any SVG element.
Without an `aria-label`, the icon is decorative and hidden from assistive technology (`aria-hidden="true"`).
With an `aria-label`, it's exposed as an image with that label.

```tsx
import { Icon, type IconProps } from '@plone/icons';

const MyIcon = (props: Omit<IconProps, 'children'>) => (
  <Icon {...props}>
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
      <path d="M13 3H11V11H3V13H11V21H13V13H21V11H13V3Z" />
    </svg>
  </Icon>
);
```

`size` accepts `2xs`, `xs`, `sm`, `base`, `lg`, `xl`, `2xl` and `3xl`.
`color` accepts any CSS color, or the name of a CSS custom property starting with `--`.
See [Styles](#styles) for how sizes and colors work without any stylesheet.

### Raw SVG files

The raw SVG files are available under `@plone/icons/svg/`.

```tsx
import addSVG from '@plone/icons/svg/add.svg';

const MyComponent = () => <img src={addSVG} alt="" />;
```

### SVG files as React components with the Vite SVGR plugin

`PloneSVGRVitePlugin` configures `vite-plugin-svgr` so that importing an SVG file with the `?react` suffix gives you a React component.
The SVG is optimized and wrapped in the `Icon` component.
Add the plugin to your `vite.config.ts`:

```ts
import { PloneSVGRVitePlugin } from '@plone/icons/vite-plugin-svgr';

export default defineConfig({
  plugins: [
    PloneSVGRVitePlugin(),
    // (...other plugins)
  ],
  // (...more Vite config)
});
```

Then import any SVG with `?react`:

```tsx
import AddSVG from '@plone/icons/svg/add.svg?react';

const MyComponent = () => <AddSVG size="xl" />;
```

To get the TypeScript types for `*.svg?react` imports, add `@plone/icons/svg` to the `types` of your `tsconfig.json`:

```json
{
  "compilerOptions": {
    "types": ["@plone/icons/svg"]
  }
}
```

## Styles

`Icon` needs no stylesheet and no Tailwind, so it works in any theme, add-on or app.
It sets its size, its default fill (`currentColor`, so the icon takes the color of the surrounding text) and `pointer-events="none"` as SVG presentation attributes.
Presentation attributes are the weakest declarations in the cascade: any CSS rule overrides them, whatever its specificity or cascade layer.
An explicit `color` prop is the exception: it's an inline style, so it wins.

`Icon` also sets `display: var(--quanta-icon-display, inline-block)` as an inline style.
It has to be inline: CSS resets, such as Tailwind's preflight, make every `svg` a block, which would break icons inline with text.
To change the display of icons, set `--quanta-icon-display` from any CSS rule, on the icon or on an ancestor:

```css
.my-toolbar .icon {
  --quanta-icon-display: block;
}
```

In a Tailwind app, a display utility on an icon such as `hidden` or `block` doesn't win over the inline style.
Use `[--quanta-icon-display:none]`, or the important modifier, as in `hidden!`.

Each `size` is a multiple of `--quanta-icon-size`, which defaults to `0.25rem`:

| `size` | Multiple | Default |
| ------ | -------- | ------- |
| `2xs`  | 3        | 12px    |
| `xs`   | 4        | 16px    |
| `sm`   | 5        | 20px    |
| `base` | 6        | 24px    |
| `lg`   | 7        | 28px    |
| `xl`   | 8        | 32px    |
| `2xl`  | 9        | 36px    |
| `3xl`  | 10       | 40px    |

Without a `size`, the icon keeps the `width` and `height` of its SVG, 24px for the Quanta icons.

To change the sizes, set CSS custom properties, on `:root` or on any ancestor of the icons:

```css
:root {
  /* Scale every size */
  --quanta-icon-size: 0.3rem;
}

.my-toolbar {
  /* Change one size only */
  --quanta-icon-size-sm: 18px;
}
```

Or size an icon with any CSS rule or class, such as `className="size-5"` in a Tailwind app.
`Icon` also sets the `q`, `icon` and `icon-<size>` classes, for your own rules.

`@plone/icons/icons.css` is deprecated and empty.
It's kept so that existing imports keep working, and will be removed in a future release.

## Adding an icon

1. Add the SVG file to `src/svg/`, using a kebab-case name, for example `src/svg/my-icon.svg`.
2. Add its React counterpart to `src/icons/`, for example `src/icons/MyiconIcon.tsx`, following the pattern of the existing icons: it renders the SVG markup inside `Icon` and accepts `IconPropsWithoutChildren`.
3. Export it from `src/icons/index.ts`.

Keep the SVG and the React component names aligned.
