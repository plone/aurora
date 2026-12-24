# @plone/icons Release Notes

<!-- You should *NOT* be adding new change log entries to this file.
     You should create a file in the news directory instead.
     For helpful instructions, please see:
     https://6.docs.plone.org/volto/developer-guidelines/contributing.html#create-a-pull-request
-->

<!-- towncrier release notes start -->

## 1.0.0-alpha.8 (2026-12-24)

### Feature

- Added `GroupIcon` and `group.svg`. @sneridagh [#479](https://github.com/plone/aurora/issues/479)
- Added `LockIcon`, `InheritedIcon` and `WarningIcon`, with their SVG files. @sneridagh [#479](https://github.com/plone/aurora/issues/479)

## 1.0.0-alpha.7 (2026-12-06)

### Bugfix

- Fixed icons rendered as blocks where a CSS reset such as Tailwind's preflight styles every `svg`, which broke icons inline with text: `Icon` sets `display: var(--quanta-icon-display, inline-block)` as an inline style. @sneridagh [#532](https://github.com/plone/aurora/issues/532)

## 1.0.0-alpha.6 (2026-12-03)

### Bugfix

- Declare the dependencies on the other `@plone/*` packages as caret ranges (`workspace:^`), not exact versions: a project that installs a newer release of one of them no longer gets two copies of it, such as two configuration registries of `@plone/registry`. @sneridagh 

## 1.0.0-alpha.5 (2026-12-03)

### Feature

- `Icon` no longer needs Tailwind or a stylesheet: it sets its size, its default fill and `pointer-events` as SVG attributes, which any CSS overrides. Sizes scale with `--quanta-icon-size`, and `--quanta-icon-size-<size>` overrides one size. `@plone/icons/icons.css` is deprecated and empty. Removed the `tailwind-variants` dependency and the `tailwindcss` peer dependency. @sneridagh 

## 1.0.0-alpha.4 (2026-12-01)

### Bugfix

- Declared `tailwindcss` as an optional peer dependency, so Plone Aurora generates the classes of the icons. @sneridagh 
- Declared `vite` as an optional peer dependency of the SVGR Vite plugin, and listed the `types` condition of its export first, so TypeScript resolves it. @sneridagh 
- `@plone/icons/svg` loads the `*.svg?react` declaration of `@plone/types` instead of declaring its own, which conflicted with it. A type check fails when the props of `Icon` and that declaration differ. @sneridagh 

## 1.0.0-alpha.3 (2026-10-29)

### Feature

- Add a mixer icon as an SVG and React component. @sneridagh 

## 1.0.0-alpha.2 (2026-10-29)

### Feature

- Added a Storybook, published at https://plone-icons.readthedocs.io/. It has the `Icon` stories moved from `@plone/components`, and a gallery of every icon. @pnicolli 
- Added a search filter to the Storybook icon gallery, so icons can be found by typing part of their name. @pnicolli 

### Internal

- Removed the test, spec, and story `exclude` entries from `tsconfig.json` that never matched any file, documenting that `check:ts` type-checks them. @sneridagh 
- Updated React Aria Components to 1.22, and moved all React Aria packages and `tailwindcss-react-aria-components` into the pnpm catalog. @sneridagh 

## 1.0.0-alpha.1 (2026-10-03)

### Feature

- Initial release of `@plone/icons`, containing the icon set, the `Icon` component and the SVGR Vite plugin previously shipped by `@plone/components`. @pnicolli

  Ship the base `Icon` styles as `@plone/icons/icons.css`. @pnicolli 

### Documentation

- Rewrote `docs/how-to-guides/icons.md` for the icon pipeline now living in `@plone/icons`. @pnicolli

  Documented the `@plone/icons/icons.css` import in `docs/how-to-guides/icons.md`, the `README.md` and the `docs/upgrade-guide/plone-components.md` upgrade guide. @pnicolli
