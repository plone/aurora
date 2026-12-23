---
myst:
  html_meta:
    "description": "How container blocks of the Plate editor, such as the accordion and the grid, hold other blocks"
    "property=og:description": "How container blocks of the Plate editor, such as the accordion and the grid, hold other blocks"
    "property=og:title": "Block containers"
    "keywords": "Plone Aurora, Plate, container, blocks, accordion, grid, inner blocks, allowedBlocks, blocksConfig"
---

# Block containers

A container block holds other blocks, such as the panels of an accordion or the columns of a grid.
The blocks it holds are its inner blocks.
They can be Plate.js elements, such as paragraphs and headings, or Plone blocks, such as an Image or a Teaser.

`@plone/plate` has a shared model for containers.
A Plate.js plugin declares that its element is a container, and the editor then applies the same rules to every container: which blocks it can hold, what happens to the ones it can't, what the slash menu offers inside it, and how the settings of its inner blocks change.
The accordion and the grid both use it, and so can the container blocks of an add-on.

This guide explains the model.
To write a container block, see {doc}`/how-to-guides/create-a-container-block`.

## The structure of a container

A container is an element of the Plate document, with the inner blocks a few levels below it.
The model names two elements:

The container element
:   The block itself, such as `accordion` or `grid`.
    It's what the slash menu inserts, and what moves, copies, and deletes as one block.

The blocks parent
:   The element whose children are the inner blocks, such as `accordion_panel_content` or `grid_column`.
    A container can have several of them, such as one per panel or per column.

```text
accordion                     ← the container element
├── accordion_panel
│   ├── accordion_panel_title
│   └── accordion_panel_content   ← a blocks parent
│       ├── p
│       └── image (Plone block)   ← inner blocks
└── accordion_panel
    └── …

grid                          ← the container element
├── grid_column               ← a blocks parent
│   └── …inner blocks
└── grid_column
    └── …inner blocks
```

The blocks parent is always below the container element, never the same element.
Elements between them, such as the accordion's panels and titles, belong to the container: the model doesn't look at them.

## Declare a container

A plugin declares its element as a container in its `container` option, with a `BlockContainerSpec`.
The option is either the spec, or a function that gets the editor and returns it, so the spec can follow the plugin's other options.

```ts
import type { BlockContainerSpec } from '@plone/plate/components/editor/plugins/containers';

const calloutContainer: BlockContainerSpec = {
  type: 'callout',
  blocksParent: 'callout_body',
  allowedBlocks: ['p', 'h2', 'h3', 'ul', 'ol', 'image'],
  label: (t) => t('my-addon.callout.label', { defaultValue: 'Callout' }),
};
```

`type`
:   The type of the container element.

`blocksParent`
:   The type of the element whose children are the inner blocks.

`allowedBlocks`
:   The blocks a blocks parent can hold: Plate.js element types, such as `p` or `h2`, and the `@type` of Plone blocks, such as `image`.
    A Plone block counts only when the editor has the Plone block adapter, and the block is registered in `config.blocks.blocksConfig`.
    A Plate.js type counts only when the editor has its plugin.

`singleBlock`
:   Whether each blocks parent holds either one Plone block, or text.
    The default is `false`.
    The grid sets it from its own `singleBlock` option.
    See {ref}`block-containers-single-block`.

`nestable`
:   Whether the container can be placed inside itself, at any depth.
    The default is `false`.

`whenDisallowed`
:   What happens to this container when it ends up where it isn't allowed, such as after a paste: `move-after`, the default, moves it after the container that can't hold it, and `unwrap` removes it and leaves its blocks in place.

`blocksConfig`
:   Overrides of the block config for the inner blocks, by block type, with `*` for every block.
    See {ref}`block-containers-inner-block-settings`.

`label`
:   The container's name, such as "Accordion", from a translate function.

`nestingNote`
:   A note that the slash menu shows inside a container that can't be nested, such as "Accordions can't be placed inside an accordion."

The editor finds the containers by reading the `container` option of its plugins.
There is no registry to add them to: adding the plugin to the editor is enough.

## What the editor does with containers

### Which blocks are available

The blocks available in a blocks parent are its container's `allowedBlocks`, without:

- the types the editor can't create, such as an unregistered Plone block;
- every container around it that can't be nested, such as an accordion anywhere inside an accordion, even when a project adds it to `allowedBlocks`.

`getAvailableInnerBlocks()` returns them.
The slash menu uses it: inside a container, it only offers the blocks available there, including the items that add-ons add to the menu.

### Keeping the blocks valid

`normalizeInnerBlocks()` keeps the children of a blocks parent valid.
A container plugin calls it from its `normalizeNode`, for its blocks parent, once the structure of its own elements is valid.

- A blocks parent without blocks gets an empty paragraph.
- A text block it can't hold becomes a paragraph, when paragraphs are allowed.
- A block of blocks it can't hold, such as a quote, or a container declared with `whenDisallowed: 'unwrap'`, is unwrapped, and its blocks stay.
- Any other block it can't hold moves after the container, so no content is lost.

The rest of the container's structure is up to its plugin, such as the accordion's panel titles or the grid's column count.

(block-containers-single-block)=

### One block per blocks parent

With `singleBlock`, an empty blocks parent can take any of the available blocks, and what it takes decides what it holds: one Plone block or container, or text, in any number of Plate.js blocks.
`getInsertableInnerBlocks()` returns the blocks that can be added at a location, and the slash menu uses it.

`withSingleBlock`, applied with `overrideEditor`, keeps the rule when blocks are added in other ways, such as a paste: the blocks that don't fit go after the container.
Content that already breaks the rule isn't changed.
The grid applies `withSingleBlock`.
A container plugin of your own that sets `singleBlock` needs to apply it too.

### Copy and paste

Copying a block inside a container gives Plate.js a fragment that starts at the top of the document, with the container around the block.
Pasted on an empty line, it would bring a whole new container with it.
`withInnerBlocksFragment`, applied with `overrideEditor`, keeps only what the selection holds in its blocks parent.
A selection across blocks parents, such as two columns, still copies their container.

(block-containers-inner-block-settings)=

### The settings of inner blocks

Inside a container, some settings of a block may not apply, such as the width of an image in a grid column, which the column sets.
A container's `blocksConfig` adapts them, by block type, which is the `@type` of a Plone block or the element type of a Plate.js block:

```ts
import { withoutFields } from '@plone/plate/components/editor/plugins/containers';

const blocksConfig = {
  image: {
    schemaEnhancer: (schema, { t }) =>
      withoutFields(
        schema,
        ['align', 'size'],
        t('my-addon.callout.imageNote', {
          defaultValue: 'Inside a callout, images use its full width.',
        }),
      ),
  },
};
```

A `schemaEnhancer` gets the block's settings schema, and the block type, the container element, and a translate function.
The `*` entry applies to every block first, then the block's own entry.
`withoutFields()` removes fields, and sets the schema's `description`, which the settings show as a note above the fields.

The container's enhancers apply last, after the `schemaEnhancer` of the selected variation and the block's own.
They have a different signature from those: see {doc}`/how-to-guides/enhance-a-block-schema`.

`getBlockConfig(editor, blockType, { at })` returns the config of a Plone block as it applies at a path, with the container's enhancers in its `blockSchema`.
Aurora's sidebar uses it for the settings of Plone blocks.

The accordion and the grid let projects change their `blocksConfig` through their plugin options.
See {doc}`/how-to-guides/configure-accordion-blocks` and {doc}`/how-to-guides/configure-grid-blocks`.

### Actions on inner blocks

Inner blocks have no toolbar of their own.
Their settings show the levels above them, such as "Page › Grid › Column 2", their position in their blocks parent, and Move up, Move down, and Delete.
These come from `InnerBlockSettingsHeader` and `InnerBlockSettingsActions`, for any container.

The actions are also functions, for the container's own controls and keys: `moveInnerBlock()`, `duplicateInnerBlock()`, and `removeInnerBlock()`, which offers to undo the deletion.

Any block, in a container or not, can add actions of its own below its settings form with the `settingsActions` component of its `blocksConfig` entry.
The sidebar renders it with the block's `data` and `onChangeBlock`, which replaces the block's data.
Build it with `SettingsSection`, `SettingsActions`, and `SettingsAction` from `@plone/plate/components/ui/settings-controls`, so it looks like the actions above.
The teaser block's "Reset to target" is one: it reads its target again with the `fetchContentItem` utility of the CMS UI.
Load it with `React.lazy`, so the public UI doesn't bundle it.

## Selection levels

A container usually has settings of its own, such as the grid's gap, and parts with settings, such as each column's width.
These are selection levels, declared in a plugin's `settings` option with a `NodeSettingsDeclaration`, apart from the container spec:

- {kbd}`Esc` selects the level above: a block, then its column, then the grid, then the page.
- The settings show the chosen level, in the host's sidebar or in a popover next to the block.
- `fromSelection` can imply a level from the caret, such as the panel whose title holds it.

Any element can be a level, inside a container or not.
The editor kit of a block with levels includes `BlockSettingsKit`, which renders the settings.

## In the published view

The published view renders the document with static plugins, and the container model isn't part of it: the data is already valid.

A block can still adapt to the container it's rendered in.
A container's static component provides a `BlockContainerInfo` with `BlockContainerProvider`, from `@plone/helpers`, and a block reads it with `useBlockContainer()`, in the editor and in the published view:

```ts
type BlockContainerInfo = {
  type: string; // such as `grid`
  data: Record<string, unknown>; // the container's data, such as the grid's gap
  index: number; // the position of the block's blocks parent, from 0
  count: number; // the number of blocks parents, such as the columns
  size?: number; // the width weight of the blocks parent, if it has one
  totalSize?: number; // the sum of the width weights
};
```

The grid provides it for each column, with its width weight, so an image can ask for a file that fits its column.
The accordion provides it for each panel, with the panel's position and no width weight.

## What a container still does itself

The model covers the rules that are the same for every container.
A container plugin still provides:

- its elements and their components, in the editor and in the published view;
- the normalization of its own structure, such as one body per callout, before it calls `normalizeInnerBlocks()`;
- its slash menu item and insert transform;
- its keyboard handling, such as {kbd}`Enter` in an accordion's panel title, or {kbd}`Backspace` after a grid;
- its selection levels and settings forms;
- its styles, following the theming contract (see {doc}`theming`).

## Limits

- A blocks parent type belongs to one container: the editor finds a container from the type of the blocks parent.
- The blocks parent must be a descendant of the container element.
  A container whose element holds its blocks directly needs an element in between, such as the callout's body.
- The slash menu items of the accordion and the grid are part of `@plone/plate`.
  A container from an add-on adds its own with `slashMenu.extendGroups` (see {doc}`/how-to-guides/add-plate-plugins`).
- `@plone/plate` runs in Volto too (see {doc}`packages-for-volto-and-aurora`).
  Containers work the same there, but Plone blocks inside them need the Plone block adapter.

## Reference

The model lives in {file}`packages/plate/components/editor/plugins/containers/`, and the selection levels in {file}`packages/plate/components/editor/plugins/block-settings/`.
Import them from `@plone/plate/components/editor/plugins/containers` and `@plone/plate/components/editor/plugins/block-settings`.

`getBlockContainer(editor, at?)`
:   The closest container around a location, by default the selection: `{ spec, container, blocksParent }`, with the node entries of the container element and of the blocks parent.
    For a path, the node at the path doesn't count, so for an inner block it's the container that holds it.

`getBlockContainers(editor, at?)`
:   All the containers around a location, from the closest one out.

`getContainerSpecs(editor)`
:   The specs that the editor's plugins declare.

`getAvailableInnerBlocks(editor, spec, ancestors?)`
:   The blocks a blocks parent can hold in this editor.
    Pass the containers around it, from `getBlockContainers()`, to leave out the ones that can't be nested.

`getInsertableInnerBlocks(editor, at?)`
:   The blocks that can be added at a location inside a container, or `undefined` outside one.
    It follows `singleBlock`.

`withSingleBlock`
:   Blocks that a `singleBlock` container can't take go after it.

`normalizeInnerBlocks(editor, node, path)`
:   Keeps the blocks of a blocks parent valid.
    Returns `true` when it changed the editor.

`withInnerBlocksFragment`
:   Copy and cut inside a blocks parent leave the container out.

`withoutFields(schema, fields, description)`
:   Removes fields from a settings schema, with a note.

`getBlockConfig(editor, blockType, { at })`
:   The config of a Plone block, with the container's `blocksConfig` applied at `at`.

`moveInnerBlock(editor, path, direction)`, `duplicateInnerBlock(editor, path)`, `removeInnerBlock(editor, path)`
:   Actions on an inner block, as one undo step.

`createEmptyParagraph()`
:   An empty paragraph, for a new blocks parent.
