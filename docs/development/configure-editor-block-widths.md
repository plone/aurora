---
myst:
  html_meta:
    "description": "Configure block widths for Plate and Plone blocks"
    "property=og:description": "Configure block widths for Plate and Plone blocks"
    "property=og:title": "Configure editor block widths"
    "keywords": "Plone Aurora, Plate, block width, editor"
---

# Configure editor block widths

This guide explains the current block width model in the Plate editor, including how shared widths are defined, how width policies are configured for Plate.js blocks and `ploneBlock` nodes, and how the selected width is injected into rendered block styles.

For the block class-name and data-attribute contract, see {doc}`block-anatomy`.

## How it works

The editor width toolbar and Plate.js width defaults are implemented by `BlockWidthPlugin` in `packages/plate/components/editor/plugins/block-width-plugin.ts`.
Registry-backed Plone block width styles are resolved through the generic style-field runtime, using `blockWidth` as a bridged style field.

The current model is:

- Widths are stored on block nodes as semantic ids such as `narrow`, `default`, `layout`, and `full`.
- The available width definitions come from `config.blocks.widths`.
- Each width definition is a `StyleDefinition`, so it can inject a full style object.
- The selected width is resolved to a style object and merged into the block element `style` prop.
- The toolbar uses the active Plate.js block policy to show only the widths allowed for that block.
- Registry-backed Plone blocks expose width controls through their schema-driven block settings form when their schema declares `blockWidth`.
- Normalization ensures Plate.js blocks and `ploneBlock` nodes get a valid `blockWidth` value.
- If a Plate.js block does not define its own `defaultWidth`, the plugin resolves it from `config.blocks.widths`.
- If a `ploneBlock` does not declare a `blockWidth` style field in its schema, `StyleFieldsPlugin` uses `defaultBlockWidth` from the Plone block config, then falls back to `default`.

The important consequence is that the node stores a width id, not a CSS value.

### Shared width definitions

All available widths are defined in `config.blocks.widths`.

The default definitions are installed in `packages/blocks/index.ts`:

```ts
config.blocks.widths = [
  {
    style: {
      '--block-width': 'var(--narrow-container-width)',
    },
    name: 'narrow',
    label: 'Narrow',
  },
  {
    style: {
      '--block-width': 'var(--default-container-width)',
    },
    name: 'default',
    label: 'Default',
  },
  {
    style: {
      '--block-width': 'var(--layout-container-width)',
    },
    name: 'layout',
    label: 'Layout',
  },
  {
    style: {
      '--block-width': '100%',
    },
    name: 'full',
    label: 'Full Width',
  },
];
```

Each item is a `StyleDefinition`:

- `name`: the value stored in `blockWidth`
- `label`: the label shown in the toolbar
- `style`: the inline style object injected into the rendered block

Plate.js blocks use the width named `default` as the shared default width.
If no `default` width exists, Plate.js blocks use the first item in `config.blocks.widths`.
For `ploneBlock` nodes, the built-in fallback ID is `default`.
Keep a `default` entry in `config.blocks.widths` unless every `ploneBlock` has a schema default or `defaultBlockWidth`.

### How styles are injected

The runtime resolves the current `blockWidth` id against `config.blocks.widths`, then injects the matching `style` object into the block element.

That means this width:

```ts
{
  name: 'layout',
  label: 'Layout',
  style: {
    '--block-width': 'var(--layout-container-width)',
  },
}
```

results in an inline CSS custom property on the block element.

The layout CSS consumes that variable in `packages/layout/styles/content-area.css`:

```css
.block .block-inner-container {
  max-width: var(--block-width, var(--default-container-width));
}
```

So the flow is:

1. The node stores `blockWidth: 'layout'`.
2. The runtime resolves `layout` in `config.blocks.widths`.
3. The runtime injects `style={{ '--block-width': 'var(--layout-container-width)' }}`.
4. CSS uses `var(--block-width)` to compute the final `max-width`.

## Configure widths for Plate blocks

Plate.js blocks are configured through `config.blocks.plateBlocksConfig`.

The default setup lives in `packages/blocks/index.ts`:

```ts
config.blocks.plateBlocksConfig = {
  p: {
    blockWidth: {
      defaultWidth: 'narrow',
      widths: ['narrow'],
    },
  },
  title: {
    blockWidth: {
      defaultWidth: 'default',
      widths: ['default'],
    },
  },
  toc: {
    blockWidth: {
      defaultWidth: 'default',
      widths: ['layout', 'default', 'narrow'],
    },
  },
  table: {
    blockWidth: {
      defaultWidth: 'default',
      widths: ['default', 'medium', 'layout', 'full'],
    },
  },
};
```

The key is the Plate element type, for example:

- `p` for paragraphs
- `title` for the title block
- `toc` for the table of contents block
- `table` for tables

### Table widths

A table takes its width from the toolbar of its cells, or from the handles on its right edge.
The toolbar offers the widths of its policy that tables support: `default`, `medium`, `layout`, and `full`.
A pasted table with many columns also only gets one of these, see {ref}`configure-editor-block-widths-pasted-tables-label`.

`medium` is a width that only tables have.
It isn't in `config.blocks.widths`: the content styles of `@plone/plate` set it, at `--block-table-medium-width`.

Other blocks are centered in the content area.
A table starts at the left edge of the `default` width and grows to the right, so its `layout` and `full` widths are at most the room from there to the right edge.
Editors can center a table, which stores `tableAlign: 'center'` on its node.
A width set with the handles is stored in pixels, as `tableWidth`, and takes precedence over `blockWidth`.

(configure-editor-block-widths-pasted-tables-label)=

### The width of a pasted table

A table with many columns is cramped in the `default` width.
`PastedTableWidthPlugin` of `@plone/plate`, with the plugin key `pastedTableWidth`, gives a table that is pasted into the editor a wider step, by the number of its columns.

| Columns | Width |
|---|---|
| Fewer than 6 | `default` |
| 6 or 7 | `medium` |
| 8 or 9 | `layout` |
| 10 or more | `full` |

The plugin only uses the widths that the `table` entry of `config.blocks.plateBlocksConfig` allows.
When the width for a column count isn't allowed, the table gets the nearest narrower one that is.
For example, with `widths: ['default', 'layout']`, a table of 6 columns stays `default`, and a table of 12 columns gets `layout`.

It applies to tables that arrive as a whole: HTML from a spreadsheet or a web page, Markdown, or a document.
It leaves the following tables alone.

-   A table that already has a `blockWidth`, such as one copied inside the editor.
-   A table pasted into another block, such as a column, which it fills.
-   A table inserted from the slash menu or a toolbar.
-   A table that gets more columns later.

The plugin is registered in `TableKit`, in {file}`packages/plate/components/editor/plugins/table-kit.tsx`, which the editor presets include.
To change the widths it uses, change the allowed widths of tables.

```ts
config.blocks.plateBlocksConfig.table.blockWidth = {
  defaultWidth: 'default',
  widths: ['default', 'layout'],
};
```

To leave the plugin out, filter it out of the plugins of the editor.
An add-on does it by shadowing the editor preset, {file}`@plone/plate/config/presets/somersault-editor.ts`, and an app that builds its own list of plugins does it there.

```ts
const plugins = preset.plugins.filter(
  (plugin) => plugin.key !== 'pastedTableWidth',
);
```

To configure a new Plate block:

```ts
config.blocks.plateBlocksConfig.myBlock = {
  blockWidth: {
    defaultWidth: 'default',
    widths: ['layout', 'default'],
  },
};
```

The `blockWidth` policy supports:

- `defaultWidth`: the width applied when the block has no explicit width
- `widths`: the allowed width ids shown in the toolbar

## Configure widths for Plone blocks with editor controls

Plone blocks expose editor width controls through their block schema.
They are stored as `ploneBlock` nodes in the Somersault value.

Example from `packages/blocks/Image/schema.tsx`:

```ts
blockWidth: {
  title: 'Block width',
  widget: 'width',
  default: 'default',
  styleField: true,
},
```

This stores the selected width id in the block data as `blockWidth`.
Because the field is marked with `styleField: true`, `StyleFieldsPlugin` can resolve that stored id to the matching style definition from `config.blocks.widths`.
The field appears in the block settings form, not in the Plate.js width toolbar.

To configure another Plone block, add a `blockWidth` property to its schema:

```ts
properties: {
  blockWidth: {
    title: 'Block width',
    widget: 'width',
    default: 'default',
    actions: ['narrow', 'default'],
    styleField: true,
  },
}
```

## Configure the default width for Plone blocks without editor controls

Some Plone blocks should get a default width without exposing a width field in their schema.
For those blocks, set `defaultBlockWidth` in `config.blocks.blocksConfig`.

```ts
config.blocks.blocksConfig.teaser = {
  id: 'teaser',
  title: 'Teaser',
  defaultBlockWidth: 'layout',
  blockSchema: TeaserSchema,
};
```

`defaultBlockWidth` only provides the fallback value.
It does not add a field to the block settings form.

If a block has neither a schema-declared `blockWidth` style field nor `defaultBlockWidth`, `StyleFieldsPlugin` uses `default`.

## Resolution order

Width policy resolution is split by block family:

- For Plate.js blocks, `BlockWidthPlugin` reads `config.blocks.plateBlocksConfig[element.type]`.
- For Plone blocks, `StyleFieldsPlugin` reads fields marked with `styleField` from `config.blocks.blocksConfig[element['@type']].blockSchema`.
- For Plone blocks without a schema-declared `blockWidth`, `StyleFieldsPlugin` reads `config.blocks.blocksConfig[element['@type']].defaultBlockWidth`.
- If no Plone block default is configured, `StyleFieldsPlugin` falls back to `default`.
- If no Plate.js registry config is found, `BlockWidthPlugin` falls back to plugin options for backward compatibility.

For Plate.js blocks, the width toolbar uses the resolved policy and the shared width definitions together:

- the policy determines which width ids are allowed
- `config.blocks.widths` determines the labels and injected styles for those ids

For `ploneBlock` nodes, the block settings form writes `blockWidth` when the schema declares the field.
`StyleFieldsPlugin` then resolves that stored value, `defaultBlockWidth`, or `default` through the same shared width definitions.

```{note}
Widths are stored in the node as `blockWidth`.
Width values should be semantic ids such as `narrow` or `layout`, not raw CSS values.
The `BlockWidthPlugin` normalizes Plate.js blocks to ensure `blockWidth` is set and valid for the current block.
The `StyleFieldsPlugin` normalizes `ploneBlock` nodes to ensure baseline `blockWidth` data is present.
The Plate.js toolbar options are sourced from `config.blocks.widths`.
The actual visual width is controlled by CSS through `--block-width`.
Schema style fields are preferred when a Plone block exposes width controls.
Use `defaultBlockWidth` only when a Plone block needs a default width without editor controls.
```
