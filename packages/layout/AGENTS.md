# AGENTS.md

This file applies only to `packages/layout` and its subdirectories.

## What This Package Is

- `@plone/layout` provides **shared structural layout elements** for Plone Aurora.
- It is consumed by both `@plone/cmsui` (editor UI) and `@plone/publicui` (public-facing pages).
- It contains: page header, footer, breadcrumbs, block renderer (`RenderBlocks`, `SomersaultRenderer`), toast notifications, and slot configuration.

## Package Model

- **Blocks rendering** (`blocks/`): `RenderBlocks` and `SomersaultRenderer` orchestrate how Somersault blocks are rendered on a page.
- **Components** (`components/`): structural UI elements (header, footer, breadcrumbs, toast).
- **Config** (`config/`): slot definitions (`slots.ts`), toast config (`toast.ts`), and layout settings (`settings.ts`).
- **Styles** (`styles/`): CSS for each layout section, organized by zone (`header.css`, `footer.css`, `content-area.css`, `publicui.css`).
  - `content.css` holds the block model's spatial relationships (category widths, spacing between blocks, nested blocks). The app loads it in both the Public UI and the CMSUI editor, inside the `plone-content` cascade layer, so blocks are laid out the same in both. Follow the authoring rules in `docs/conceptual-guides/add-on-styles-loader.md`: no `@layer`, and selectors inside `:where()`.
  - `content.css` lays the blocks out as a stack: each block full width and flush at the top, with the gap after it as the block's own bottom padding (`--block-spacing-after`), so a block's background (`--block-background`) includes it. A block theme (`data-surface="block"`, both `--theme-color` and `--theme-foreground-color` of volto-light-theme required) gets the theme as the contract's colours on its element, which is painted the same way, as a band (a piece of the stack); on a change of theme the pieces on both sides get `--block-theme-spacing`, and neighbours with the same theme keep their usual gaps, from the `data-theme-previous` and `data-theme-next` attributes that `@plone/plate` sets; the roles and the brand are re-pointed on its children, and its values never point at `--background`, `--foreground`, `--card`, `--card-foreground`, `--border`, `--input`, `--muted` or `--muted-foreground`; a block that paints the theme on a part of its own sets `--block-theme-paint: transparent`, `--block-theme-spacing-before: 0` and `--block-theme-spacing-after: var(--block-gap)` on its element. Next step: cancel the gap before a block with a different background. Block packages set the values, never outer margins or padding. The frame styles apply the `--gutter` and `--content-spacing` tokens; themes set their values.
- **Specificity**: every selector in the frame styles and in the slot, view and `EventDetails` CSS Modules is wrapped in `:where()`: zero specificity (a trailing pseudo-element such as `::after` stays outside), gated by stylelint's `selector-max-specificity` (Toolbar excluded). Precedence comes from the layers and, within a file, from source order: base rules before their state rules. The CSS Modules sit in the nested `plone-layout.modules` layer, so the frame styles directly in `plone-layout` win over them whatever order the sheets load in.
- **Containers**: the frame styles make `#header`, `#footer` and `.content-area` the `header`, `footer` and `content` inline-size containers. Themes write their responsive rules as container queries on them, so each region follows its own width: the content area, for example, is narrower when the toolbar is shown. These containers exist in the Public UI only.
- **Page titles**: views without blocks render `components/DocumentTitle`, which uses the title block's markup, so every page has one `h1` styled like the title block.
- **Related items**: `slots/RelatedItems` is in the `belowContent` slot. It has no setting: an app hides or replaces it through the slots API. Its class names, `related-items`, `related-items-title` and `related-items-list`, are global, for themes.
- **Quanta in the Public UI**: the toolbar, and `Link` in `EventDetails` and `LinkView`, are `@plone/quanta` components. They need the Quanta palette and the `@source` entries in `@plone/theming`, and the Quanta colors import in `styles/publicui.css`. Keep them until those components are replaced.
- **Portals**: `components/PortalScope` makes the react-aria overlays below it (menus, popovers, modals, tooltips) render inside a given element instead of `body`. The Public UI mounts it around `.app-slot` (`@plone/publicui`'s `routes/index.tsx`), so an overlay such as the language switcher's menu gets the theme's tokens, font and line height, which are set on `.app-slot`. `getContainer` falls back to `document.body` and must never return null: react-aria then renders no overlay at all. The Toolbar keeps its own provider (its desktop menus render inside its shadow root) and its mobile sheets portal to `body` on purpose; leave both alone. Overlays render inside `.app-slot`, so a theme must not make `.app-slot` a containing block or a clipping box: no `transform`, `filter`, `backdrop-filter`, `perspective`, `contain`, `container-type` or `will-change` of those properties, and no `overflow` other than `visible`. Otherwise `position: fixed` overlays are positioned against it, or clipped.
- **Toolbar theming**: the toolbar renders inside a shadow root, outside `.app-slot`, so it only inherits `:root` values and the editing chrome stays neutral (the Quanta palette); do not map it to the contract tokens. A theme or add-on changes it through:
  - Custom properties, read inside the shadow root: `--plone-toolbar-width`, `--plone-toolbar-background`, `--plone-toolbar-button-color`, `--plone-toolbar-button-focus-outline`, and the button backgrounds `--plone-toolbar-button-background-color` with the `-hover`, `-active`, `-primary`, `-primary-hover`, `-primary-active` and `-secondary-active` variants (`--plone-toolbar-button-background-secondary` and `-secondary-hover` for the secondary button).
  - Shadow parts, with `#toolbar::part(...)` (there are no nested shadow roots, so no `exportparts` is needed): `toolbar`, `toolbar-buttons`, `toolbar-region`, `toolbar-button` and `popover`. A part takes no descendant selectors, and the host page's rules win over the shadow root's own, so prefer the custom properties where one exists.
- Storybook is configured under `.storybook/`.

## Editing Rules

- Do not add **app-specific or CMS-specific logic** here. Layout components must work equally in both `cmsui` and `publicui` contexts.
- Keep block renderer logic in `blocks/` — do not spread rendering concerns into component files.
- When adding a new layout zone or structural component, add a corresponding CSS file in `styles/`.
- Write Storybook stories for new visual components.
- Do not add data-fetching logic here; layout components receive data via props or slots.

## Validation

```sh
pnpm --filter @plone/layout test --run
pnpm --filter @plone/layout check:ts
```

For Storybook:

```sh
pnpm --filter @plone/layout storybook
```
