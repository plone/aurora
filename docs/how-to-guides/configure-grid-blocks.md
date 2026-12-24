---
myst:
  html_meta:
    "description": "Configure the grid block of Plone Aurora, and use it in editors outside Aurora"
    "property=og:description": "Configure the grid block of Plone Aurora, and use it in editors outside Aurora"
    "property=og:title": "Configure grid blocks"
    "keywords": "Plone Aurora, Plate, grid, columns, block, layout, add-on, Volto"
---

# Configure grid blocks

This guide shows how to configure the grid block, columns side by side, each with its own blocks and a width weight.
It also shows how a block adapts to the column it sits in, and what an editor outside Aurora, such as one in Volto, needs to use the grid.

The grid is a Plate.js block of `@plone/plate`, in the editor and renderer kits that every Plate preset uses.
Its data is described in the grid's block documentation, {file}`packages/plate/docs/grid.block.md`.

## Editing

Editors insert a grid from the block chooser or the slash menu, where it is in "Most used", or turn selected blocks into one.
A new grid has two equal columns, with the caret in the first one, and its settings open.

- Each column holds blocks, as a small document: {kbd}`Enter` adds a block, and {kbd}`/` offers the blocks a column can hold.
- A handle at the top of a column moves, duplicates, and deletes it, and its grip drags it onto another column of the grid, whose place it takes.
  The grip works with the mouse, touch, and the keyboard: {kbd}`Enter` starts the drag, {kbd}`Tab` goes to a column, and {kbd}`Enter` drops.
  {kbd}`Alt+Shift+←` and {kbd}`Alt+Shift+→` move the column that holds the caret.
- A {guilabel}`+` in the gaps between columns, and at the outer edges, inserts a column there.
- {kbd}`Esc` selects the level above: a block, its column, the grid, then the page.
- The grid's settings set its headline, then, in its {guilabel}`Columns` section, the column count, the column widths, the gap, and whether the columns stack on narrow widths, and, after them, in the {guilabel}`Appearance` section, the Theme.
- A column's settings show a map of the grid, to go to another column, and group its actions: its position, adding a column before or after it, and duplicating or deleting it.
- The settings are built with Quanta, so they look like the host's other settings.
- Copying or cutting blocks inside a column copies the blocks only, without the grid around them.

## Options

The grid plugin takes these options.

`maxColumns`
:   The most columns a grid can have.
    The default is `4`.

`layouts`
:   The layouts offered for each column count, as lists of column weights.
    A column with weight `2` is twice as wide as one with weight `1`.
    The defaults are `1:1`, `2:1`, and `1:2` for 2 columns, `1:1:1`, `2:1:1`, `1:2:1`, and `1:1:2` for 3 columns, and equal columns for 4.

`allowedBlocks`
:   The blocks a column can hold: Plate.js element types, such as `p` or `h2`, and the `@type` of Plone blocks, such as `image`.
    The default is text, headings, lists, quotes, and the Image, Teaser, Video, and Listing blocks.
    Lists are paragraphs, so `p` allows them too.
    A Plone block is only offered when the editor has the Plone block adapter and the block is registered.
    Grids are never allowed inside a grid.

`singleBlock`
:   Whether each column holds either one Plone block, or text, as in Volto's grid.
    The default is `false`: a column holds any number of the allowed blocks.
    See {ref}`configure-grid-blocks-single-block-label`.

`blocksConfig`
:   Rules for the blocks inside a grid, by block type.
    Each entry has a `schemaEnhancer`, `(schema, { blockType, container, t }) => schema`, that adapts the block's settings inside a grid.
    An entry replaces the default rule of its block type, and the other defaults stay.
    The `*` entry applies to every block, before the block type's own.
    By default, no block offers a Theme (`*`), since the blocks take the grid's, and images don't offer size or alignment, since the column sets their width.

Set them from an add-on in both {file}`config/plate-editor.ts` and {file}`config/plate-renderer.ts`, so the editor and the published view agree.
See {doc}`add-plate-plugins` for how these modules are loaded.
Reconfigure the plugin that's already in the list, so it keeps its component.

```ts
// my-addon/config/grid-options.ts
export const gridOptions = {
  maxColumns: 3,
  layouts: {
    2: [
      [1, 1],
      [3, 1],
      [1, 3],
    ],
  },
};
```

```ts
// my-addon/config/plate-editor.ts
import type { PlateEditorExtension } from '@plone/plate/extensions';
import { gridOptions } from './grid-options';

const extension: PlateEditorExtension = {
  plugins: (plugins) =>
    plugins.map((plugin) =>
      plugin.key === 'grid' ? plugin.configure({ options: gridOptions }) : plugin,
    ),
};

export default extension;
```

Do the same in {file}`config/plate-renderer.ts`.

To change the rules for an add-on block, add an entry for it:

```ts
import { withoutFields } from '@plone/plate/components/editor/plugins/containers';

export const gridOptions = {
  blocksConfig: {
    mainslider: {
      schemaEnhancer: (schema) =>
        withoutFields(schema, ['autoplay'], "Sliders inside a grid don't play on their own."),
    },
  },
};
```

(configure-grid-blocks-single-block-label)=

## Hold one block per column

In Volto, each column of a grid holds a single block.
Set `singleBlock` to get grids that work that way.

```ts
// my-addon/config/grid-options.ts
export const gridOptions = {
  singleBlock: true,
};
```

- An empty column shows no text editor, only a placeholder with a {guilabel}`+` button in its center.
  The button opens the block chooser, with the Plone blocks of `allowedBlocks`, and Text.

  ```{image} /_static/how-to-guides/configure-grid-blocks/single-block-empty.png
  :alt: A grid with two empty columns. Each one is covered by a gray placeholder with a big round plus button in its center.
  ```

  ```{image} /_static/how-to-guides/configure-grid-blocks/single-block-chooser.png
  :alt: The block chooser, open below the plus button of the first column. It offers Text, Image, Teaser, Video, and Listing.
  ```

- Once it has a Plone block, such as a Teaser, the column is full, and nothing else can be added.
- With Text, the column holds text only: paragraphs, and the headings, lists, and quotes that `allowedBlocks` has.
  There, {kbd}`/` only offers those.
  A text column that's left empty shows the placeholder again.

  ```{image} /_static/how-to-guides/configure-grid-blocks/single-block-text.png
  :alt: A grid with a Teaser block in the first column, and text in the second one. The slash menu is open in the text, and only offers text, headings, lists, and a blockquote.
  ```

- To choose another block, use {guilabel}`Clear column`, in the toolbar at the top of the column or in the column's settings.
  It empties the column, and the placeholder is back.
  On a Plone block, {kbd}`Backspace` and {kbd}`Delete` do the same.
- Blocks that don't fit in their column, such as an image pasted in a text column, go after the grid, and so do the blocks of the columns removed by lowering the column count.
- Turning selected blocks into a grid gives each Plone block, and each run of text, a column of its own.

Set the option when you start a project.
It isn't meant for sites that already have grids with more than one block in a column: when an editor changes such a grid, the blocks that don't fit move below it.

## Adapt a block to its column

A block inside a grid can read where it sits with `useBlockContainer()`, from `@plone/helpers`, in the editor and in the published view.
It returns `null` outside a container.
In a grid column, it returns the grid's data, the column's position and count, its weight, and the grid's total weight.

```tsx
import { getBlockContainerShare, useBlockContainer } from '@plone/helpers';

const MyBlockView = (props) => {
  const container = useBlockContainer();
  // For example 0.5 in the first column of a 1:1 grid.
  const share = getBlockContainerShare(container);
  // …
};
```

Grid columns also give the blocks inside them their share of the content width through `ColumnWidthContext`, which `useColumnWidth()` reads.
The Image and Teaser blocks use it to set the image's `sizes`, so browsers load a file that fits the column.

## Theme

The grid offers a Theme in its settings, one of `config.blocks.themes`, like every block, and stores it in its `theme` field.
The blocks inside its columns take the grid's theme, and don't offer a Theme of their own: their settings show the grid's, and lead to it.
Their stored theme applies again when they move out of the grid.
See {ref}`configure-style-fields-block-themes-label`.

## Style the grid

With a theme, the grid is painted as a band, headline and columns included: see {ref}`style-blocks-in-a-theme-block-themes-label`.
See the grid in {doc}`style-blocks-in-a-theme`.

## Use the grid outside Aurora

The grid depends only on Plate.js and `@plone/plate`.
An editor outside Aurora, such as one in Volto, gets it from the `block-editor` and `block-renderer` presets of `@plone/plate`.

Translations
:   Pass `PlateEditor` a `t` function and the `language`, or the legacy `intl` object.
    Untranslated strings fall back to English.

Styles
:   Load {file}`@plone/plate/styles/content.css` for the published view and the blocks in the editor.

Settings
:   The settings of the grid open in a popover from the column handle.
    A host with a settings sidebar passes `settingsContainer`, a function that returns the sidebar's element, to `PlateEditor`, and the settings render there instead.

Drag and drop
:   The column grips use React Aria's drag and drop, which needs no provider.
    An editor that also has `@plone/plate`'s `DndKit`, for its block handles, gives grid columns no block handle of their own.

Plone blocks
:   Image, Teaser, Video, and Listing blocks in columns need the Plone block adapter, which Aurora's `somersault` presets include.
    Without it, columns hold text blocks only.
