---
myst:
  html_meta:
    'description': 'Configure schema-driven style fields in Plone Aurora'
    'property=og:description': 'Configure schema-driven style fields in Plone Aurora'
    'property=og:title': 'Configure style fields'
    'keywords': 'Plone Aurora, style fields, theme, blocks, Plate'
---

# Configure style fields

This guide explains how to configure Plone blocks styles based on fields in the block schema in Plone Aurora.
It uses a `theme` field as its example, because that is the common case for the new style field system.

Every block already offers a Theme, from `config.blocks.themes`.
To change the themes, or to turn the Theme off for a block, see {ref}`configure-style-fields-block-themes-label`.

Use this model when you want a block to store a semantic ID, such as `default` or `sand`, and resolve that ID to a runtime style object later.

## How it works

The style field system has three parts:

1. The block schema marks a field as a style-backed field.
2. A registry utility returns the `StyleDefinition[]` for that field.
3. Runtime resolves the stored ID to a `style` object, and injects it into the rendered block.

The important consequence is that the block stores a semantic ID, not raw CSS.

For example, a block can store `sand` as an identifier:

```ts
{
  '@type': 'teaser',
  theme: 'sand',
}
```

And Plone Aurora can later resolve `sand` to a CSS variable:

```ts
{
  '--theme-color': 'wheat',
}
```

## Mark the schema field

Configure generic style fields in the Plone block schema.
Add the field as usual, then mark it with `styleField: true`.

```ts
export function TeaserSchema(): JSONSchema {
  return {
    title: 'Teaser',
    fieldsets: [
      {
        id: 'default',
        title: 'Default',
        fields: ['theme'],
      },
    ],
    properties: {
      theme: {
        title: 'Theme',
        widget: 'choices',
        default: 'default',
        choices: [
          ['default', 'Default'],
          ['sand', 'Sand'],
          ['night', 'Night'],
        ],
        styleField: true,
      },
    },
    required: [],
  };
}
```

The schema is now the source of truth for:

- the field name
- the widget
- the default value
- the available values exposed by the widget

Plone Aurora reads this metadata from the schema at runtime.

## Register the style definitions

Next, register a `styleFieldDefinition` utility for the field name.
The following code example shows how to register a `theme` field.

```ts
config.registerUtility({
  type: 'styleFieldDefinition',
  name: 'theme',
  method: ({ blockType }) => {
    const blockConfig = blockType
      ? config.blocks.blocksConfig?.[blockType]
      : undefined;

    return blockConfig?.themes ?? config.blocks.themes ?? [];
  },
});
```

This utility must return an array of `StyleDefinition` items:

```ts
config.blocks.themes = [
  {
    name: 'default',
    label: 'Default',
    style: {},
  },
  {
    name: 'sand',
    label: 'Sand',
    style: {
      '--theme-color': 'wheat',
      '--theme-foreground-color': '#2b2111',
    },
  },
  {
    name: 'night',
    label: 'Night',
    style: {
      '--theme-color': '#111',
      '--theme-foreground-color': '#fff',
    },
  },
];
```

Each item has:

`name`
: the literal stored in the block data

`label`
: the human-readable label

`style`
: the inline style object injected at runtime

## Use the field in block data

Once the schema field and utility are registered, the block only stores the selected ID:

```ts
{
  '@type': 'teaser',
  theme: 'night',
}
```

At render time, Plone Aurora:

1. inspects the schema
2. finds fields marked with `styleField`
3. looks up a `styleFieldDefinition` utility with the same field name
4. resolves the stored value against the returned `StyleDefinition[]`
5. injects the matching `style` object into the block wrapper

Style fields only resolve semantic values into styles.
They do not add the block model class-name contract.
For `.block.block-<type>.category-<category>` and `data-block-*` attributes, see {doc}`../development/block-anatomy`.

## Nested storage

If the value must be stored under a nested key, use an object marker instead of `true`.

```ts
theme: {
  title: 'Theme',
  widget: 'choices',
  default: 'default',
  choices: [
    ['default', 'Default'],
    ['sand', 'Sand'],
  ],
  styleField: {
    path: 'styles.theme',
  },
}
```

This stores the selected value under:

```ts
{
  styles: {
    theme: 'sand',
  },
}
```

Use this only when you need compatibility with an existing data shape (eg. Plone Volto's legacy blocks).
For new Plone Aurora code, flat fields such as `theme` are the preferred default.

## Why `blockWidth` is different

`blockWidth` is a reserved style field with existing editor UI and shared width definitions.
Do not create a separate custom field for setting block widths.

That means:

- generic style fields such as `theme` are schema-driven
- Plate.js block widths are configuration-driven
- registry-backed Plone block widths are schema-driven when they expose editor controls
- registry-backed Plone block widths can use `defaultBlockWidth` when they only need a default value

How `blockWidth` is resolved depends on where the block is rendered:

- In the Plate editor, Plate.js blocks use `BlockWidthPlugin`.
  It reads their width policy from `config.blocks.plateBlocksConfig[element.type]`.
- In the Plate editor, registry-backed Plone blocks are adapted to `ploneBlock` nodes.
  They do not use `BlockWidthPlugin`.
  `StyleFieldsPlugin` reads their real Plone block type from `element['@type']`, then reads `blockWidth` from fields marked with `styleField` in that block schema.
  If the schema does not mark `blockWidth` as a style field, `StyleFieldsPlugin` uses `config.blocks.blocksConfig[element['@type']].defaultBlockWidth`.
  If that default is not configured, it uses `default`.

The global width definitions themselves have not changed.
They are still defined in `config.blocks.widths` and resolved through the registered `blockWidth` style definitions.

## Theme example

Take the foregoing parts and put them together to form a complete theme example.

```ts
config.blocks.themes = [
  {
    name: 'default',
    label: 'Default',
    style: {},
  },
  {
    name: 'sand',
    label: 'Sand',
    style: {
      '--theme-color': 'wheat',
      '--theme-foreground-color': '#2b2111',
    },
  },
];

config.registerUtility({
  type: 'styleFieldDefinition',
  name: 'theme',
  method: () => config.blocks.themes,
});
```

This is the simplest useful version.
The utility just returns the shared theme definitions from `config.blocks.themes`.

You could make the `method` more elaborate, as shown above, for example:

```ts
config.registerUtility({
  type: 'styleFieldDefinition',
  name: 'theme',
  method: ({ blockType }) => {
    const blockConfig = blockType
      ? config.blocks.blocksConfig?.[blockType]
      : undefined;

    return blockConfig?.themes ?? config.blocks.themes ?? [];
  },
});
```

That version is more flexible, because it allows block-specific theme definitions with a global fallback.
However, it is also more complex.

If you do not need block-specific theme sets, prefer the simpler version that returns `config.blocks.themes` directly.

```ts
export function TeaserSchema(): JSONSchema {
  return {
    title: 'Teaser',
    fieldsets: [
      {
        id: 'default',
        title: 'Default',
        fields: ['theme'],
      },
    ],
    properties: {
      theme: {
        title: 'Theme',
        widget: 'choices',
        default: 'default',
        choices: [
          ['default', 'Default'],
          ['sand', 'Sand'],
        ],
        styleField: true,
      },
    },
    required: [],
  };
}
```

```ts
{
  '@type': 'teaser',
  theme: 'sand',
}
```

That `sand` value is resolved at runtime to:

```ts
{
  '--theme-color': 'wheat',
  '--theme-foreground-color': '#2b2111',
}
```

(configure-style-fields-block-themes-label)=

## Block themes

Every block in Plone Aurora offers a Theme, in the shape of the block themes of volto-light-theme:

- the Plone blocks of `config.blocks.blocksConfig`;
- the Plate.js blocks of `config.blocks.plateBlocksConfig`, such as paragraphs, headings, and tables;
- the containers, the accordion and the grid.

Every block has settings in the sidebar, even a paragraph, in the same order:

1. The block's own settings: its first fieldset, then its other fieldsets.
2. {guilabel}`Layout`: its width and its alignment.
3. {guilabel}`Appearance`: its Theme.

Layout and Appearance hold the fields every block may have, whatever its own settings are.
They're always open, and a block shows only the ones its schema has.
A block without any of these settings says so.
The Plate.js blocks with a toolbar, such as paragraphs and headings, also have their Theme in the editor toolbar, as a shortcut: a button with the color and the name of the current theme, which opens a short list of the themes.
With several blocks selected, it sets the theme of all of them.

The themes come from `config.blocks.themes`, and only from there: a block has no list of its own.
`@plone/blocks` sets two, and the first one is the default:

```ts
config.blocks.themes = [
  { name: 'default', label: 'Default', style: {} },
  {
    name: 'grey',
    label: 'Grey',
    style: {
      '--theme-color': 'var(--secondary)',
      '--theme-foreground-color': 'var(--secondary-foreground)',
      '--theme-high-contrast-color': 'var(--popover)',
    },
  },
];
```

`default` has no style, so a block without a theme follows the page, its skin, and its color mode.
`grey` points at the roles, so a skin recolors it.

An add-on replaces the list, or adds to it, after `@plone/blocks` is installed:

```ts
config.blocks.themes = [
  ...config.blocks.themes,
  {
    name: 'primary',
    label: 'Primary',
    style: {
      '--theme-color': 'var(--primary)',
      '--theme-foreground-color': 'var(--primary-foreground)',
    },
  },
];
```

With fewer than two themes, no block offers a Theme.

### How a block stores its theme

The block stores the name of its theme in its `theme` field, at the top level of its data, as in volto-light-theme:

```ts
{ '@type': 'teaser', href: [], theme: 'grey' }
{ type: 'p', theme: 'grey', children: [{ text: 'Opening hours' }] }
```

Only a theme that an editor chose is saved.
Choosing the default theme removes the stored one.
A block without one shows the default theme, so adding block themes to a site, or changing the default, doesn't change its content.
A theme that the site no longer has shows the default, and the block keeps the name.

The Theme field is a style field, and an Appearance field: it's added to the properties of the block's schema, so the style fields apply it, but to none of its fieldsets.
The sidebar renders it in the Appearance section, the same for every block, with `LayoutAndAppearance` from `@plone/plate/components/ui/layout-and-appearance`:

```ts
theme: {
  title: 'Theme',
  widget: 'themeColorSwatch',
  default: 'default',
  choices: [
    ['default', 'Default'],
    ['grey', 'Grey'],
  ],
  styleField: { storeDefault: false },
}
```

A block whose schema has its own `theme` field keeps it.
If the field has no `styleField`, as in volto-light-theme, it gets `{ storeDefault: false }`, so the block is painted with its theme.
Set `styleField: false` for a `theme` field that isn't a style field.
Wherever the schema lists it, such as volto-light-theme's {guilabel}`Styling` fieldset, the sidebar takes it out of the fieldset and renders it in the Appearance section.
The same goes for the fields of the Layout section, `blockWidth` and `align`: the image block lists them in its {guilabel}`Default` fieldset, and the sidebar renders them in Layout.
`withoutLayoutAndAppearance` from `@plone/plate/components/ui/layout-and-appearance` gives a schema without them in its fieldsets, for the form of the block's own settings, and drops a fieldset they leave empty.
These fields stay in the schema's properties, so the style fields apply them.
`styleField: { storeDefault: false }` tells the style fields not to store the default in the data; the default applies either way.
The picker shows each theme as a swatch with its own colors, and marks the default.
Hovering a swatch, or reaching it with the keyboard, shows a preview of a block with that theme: a title, some text and a link.
On a touch screen, the preview of the chosen theme is below the swatches.
It offers {guilabel}`Reset to default` while the block stores another theme, and says when the stored theme no longer exists.
The CMSUI's `themeColorSwatch` widget renders the same picker, for a form outside the block settings that lists the field.
The registry's `theme` style field definitions, registered by `@plone/blocks`, return `config.blocks.themes`.
Without them, as in Volto, the style fields of `@plone/plate` read `config.blocks.themes` directly.

### Turn the Theme off for a block

Set `blockThemes: false` in the block's config:

```ts
config.blocks.blocksConfig.separator.blockThemes = false;
config.blocks.plateBlocksConfig.hr.blockThemes = false;
```

`@plone/blocks` turns it off for the title, the separator (`hr`), and the columns of a column group, whose group has the theme.
A Plate.js block that isn't listed in `config.blocks.plateBlocksConfig` has no Theme, and neither has a Plate.js block nested in another block, such as a paragraph in a table cell.

### Blocks inside a container

A block inside a container, such as an accordion or a grid, takes the container's theme.
It doesn't offer a Theme of its own, and a theme it stored, for example before it was moved into the container, isn't applied there.
It applies again when the block moves out.
Its settings show the theme it takes instead, with a button that selects the container, where the theme is changed.

The container's rules for its inner blocks remove the field with `withContainerTheme` from `@plone/plate/components/editor/plugins/block-themes`.
A container of an add-on does the same in its `blocksConfig`:

```ts
import { withContainerTheme } from '@plone/plate/components/editor/plugins/block-themes';

blocksConfig: {
  '*': {
    schemaEnhancer: withContainerTheme,
  },
},
```

A container that has no Theme, for example because its config sets `blockThemes: false`, has none to give.
The blocks inside it offer their own, and apply it.

### Block themes color the whole block

A theme follows the custom properties of the block themes of volto-light-theme: the same property names work in Volto.
In Aurora, a theme that sets both `--theme-color` and `--theme-foreground-color` colors the whole block:

- The block gets `data-surface="block"`, and is painted with the theme.
- The blocks and components inside it follow the theme: lines, muted text, cards, links, buttons, and the focus ring.

| Property                                                  | Required        | For                                                                        |
| --------------------------------------------------------- | --------------- | -------------------------------------------------------------------------- |
| `--theme-color`                                           | Yes             | The background.                                                            |
| `--theme-foreground-color`                                | Yes             | The text.                                                                  |
| `--theme-low-contrast-foreground-color`                   | No              | The muted text.                                                            |
| `--theme-high-contrast-color`                             | No              | What sits on the theme, such as a teaser's card.                           |
| `--theme-accent-color`, `--theme-accent-foreground-color` | No, Aurora only | Links, buttons, and the focus ring. Without them, they use the text color. |

A theme without both required properties, such as a `default` with an empty `style` or a preset that only sets colors, does nothing in Aurora.
The style fields set the optional properties that a preset leaves out to `initial`, so a nested block theme doesn't inherit the outer theme's.

The values may point at the page's roles and brand, and at any other token.
Point them at the roles, and a skin or a color mode recolors the blocks that use the theme.

The values must never point at `--background`, `--foreground`, `--card`, `--card-foreground`, `--border`, `--input`, `--muted`, or `--muted-foreground`.
On the block they are the theme's own values, and the reference would be a cycle.
The style fields warn in the browser console about such a theme.
{ref}`theming-block-themes-label` explains how block themes work.

### How block themes follow volto-light-theme

The same:

- `config.blocks.themes`, as `{ name, label, style }` style definitions, with the same custom properties, and the first theme as the default.
- The `theme` field, at the top level of the block's data, so content moves between Volto and Aurora as it is.
- The blocks inside a grid or an accordion take its theme, and the container's `blocksConfig` removes their field.
- The widget's name, `themeColorSwatch`, which always shows the global themes.
  The block settings of Aurora don't use it: they render the Theme in the Appearance section.

Different:

- Every block offers a Theme, unless its config sets `blockThemes: false`.
  volto-light-theme adds the field block by block, with `defaultStylingSchema`.
- A block has no theme list of its own: volto-light-theme reads `blocksConfig[type].themes` and `defaultTheme` first.
- `default` has no style, so it follows the page and its color mode, where volto-light-theme's sets white.
  A block with the default theme isn't a block theme, and isn't painted.
- The default isn't stored in the block's data.
- The field's title is {guilabel}`Theme`, where volto-light-theme says {guilabel}`Background color`.
- The Theme is in the Appearance section after the block's own settings, where volto-light-theme puts it in a {guilabel}`Styling` fieldset.
- A block inside a container shows the theme it takes, where volto-light-theme leaves the field out.
- A block is painted on its own element, `data-surface="block"`, with the roles mapped onto it by `@plone/layout`.
  volto-light-theme sets the properties inline on the block wrapper, adds `has--background-color--<name>` classes and neighbour classes, and groups consecutive blocks with the same theme into one `blocks-group-wrapper`.
  Aurora sets `data-style-theme="<name>"`, and doesn't group bands yet: each block is a band of its own.
- A block in a container doesn't apply its stored theme at all, where volto-light-theme lets an inner block with a theme other than `default` keep it.
- The core blocks don't paint cards with `--theme-high-contrast-color`: it is `--card` on the themed block, for a theme or a block that draws cards.

## Native Plate blocks

A Plate.js block, such as the grid, has no entry in `config.blocks.blocksConfig`.
It declares its settings in its plugin options instead, so it works in any editor that installs `@plone/plate`:

`schema`
: The block's settings schema, or a function that returns it, as for a Plone block's `blockSchema`.
The function also gets the plugin's options, as `options`.
Fields marked with `styleField` are style fields.

`styleDefinitions`
: Optional definitions for the block's style fields, by field name, as lists of style definitions, or a function of the plugin's options that returns them.
They come first.
Without them, the registry's `styleFieldDefinition` utility of the same name provides the definitions.

```ts
const themes = [
  { name: 'default', label: 'Default', style: {} },
  { name: 'sand', label: 'Sand', style: { '--theme-color': 'wheat' } },
];

const CardPlugin = createSlatePlugin({
  key: 'card',
  node: { isElement: true },
  options: {
    schema: () => ({
      title: 'Card',
      fieldsets: [{ id: 'default', title: 'Default', fields: ['theme'] }],
      properties: {
        theme: { title: 'Background', default: 'default', styleField: true },
      },
      required: [],
    }),
    styleDefinitions: { theme: themes },
  },
});
```

The block then gets the same CSS custom properties and `data-style-*` attributes as a Plone block, in the editor and in the published view.
Native blocks get their defaults at any depth, for example inside an accordion panel.
A block that brings its own definitions works without any site configuration, and a site can take over later by registering a `styleFieldDefinition` utility, without changing saved content.

The definitions get the data of the container the block is in, as `container`, so they can depend on it.

## Summary

For generic style-backed fields:

- define the field in the schema
- mark it with `styleField`
- set its `default` in the schema
- expose its values through `choices` or `actions` (or other widget configuration)
- register a `styleFieldDefinition` utility with the same field name

For registry-backed Plone blocks with editor width controls, define `blockWidth` in the block schema and mark it with `styleField`.
For registry-backed Plone blocks that need a default width without editor controls, set `defaultBlockWidth` in `config.blocks.blocksConfig`.
For Plate-native blocks, keep using the existing `blockWidth` configuration in `plateBlocksConfig`, and declare other style fields in the plugin's `schema` option.

Every block offers a Theme from `config.blocks.themes`, without any of these steps: see {ref}`configure-style-fields-block-themes-label`.
