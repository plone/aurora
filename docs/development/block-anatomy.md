---
myst:
  html_meta:
    "description": "Block anatomy contract for Plone Aurora"
    "property=og:description": "Block anatomy contract for Plone Aurora"
    "property=og:title": "Block anatomy"
    "keywords": "Plone Aurora, blocks, Plate, block model, anatomy"
---

# Block anatomy

Plone Aurora exposes a shared block anatomy contract for both public rendering and Plate/Somersault rendering.

## Plone Aurora's block model

In the past, the Plone's block engines used different approaches, improving and iterating them over the years.
We identified several of these iterations, and defined what we called the Block Model v3.
It is the model behind Plone Aurora block anatomy contract, and from now on, it is simply referred to as the block model.
Its main goal is to keep view mode and edit mode structurally aligned so the same CSS can work in both places.
Instead of letting each block invent its own wrapper layout, the framework provides a standard two-level structure and leaves the block component focused on content and behavior.

The important ideas are:

- The outer container is responsible for full-width page placement, theme styling, and the gap after the block.
- The inner container controls content width and centering.
- Block categories drive spacing behavior between adjacent blocks, so spacing decisions stay consistent across the site.
- Blocks should stay simple and render their actual content directly, without adding extra layout wrappers unless they are genuinely needed.
- The model is opt-in, which keeps existing blocks compatible while allowing v3-capable blocks to adopt the shared structure.

In practice, that means the block model defines the structure around a block, while the block itself stays focused on the content it renders.

The outer block element receives:

```html
class="block block-<type> category-<category>"
data-block-type="<type>"
data-block-category="<category>"
```

For example, a teaser block in the teaser category renders as:

```html
<div
  class="block block-teaser category-teaser"
  data-block-type="teaser"
  data-block-category="teaser"
>
  <div class="block-inner-container">...</div>
</div>
```

(block-anatomy-spacing-label)=

## Spacing around blocks

A block sets no outer margins or padding of its own.
The content is a stack of blocks, each full width and flush at the top.
The gap after a block is the block's own bottom padding, which `@plone/layout`'s {file}`styles/content.css` reads from the `--block-spacing-after` token.
It falls back to `--block-spacing`, the default gap that a theme sets.
Because the gap is part of the block, the block's background, `--block-background`, includes it.
A block with a block theme is painted the same way, as a band, with the same room at the top as its gap, and the next block gets room at its top: see {ref}`theming-block-themes-label`.

Block packages and themes set the values of these tokens, never margins or padding.
A block sets its own gap with `--block-spacing-after`.
To give a block more room before it, set `--block-spacing-after` on the block that precedes it.

`@plone/plate` does this for headings and the title:

- `--block-h1-spacing-before` to `--block-h6-spacing-before` set the room before a heading.
  `h5` and `h6` follow `h4`.
  The room is the gap after the block that precedes the heading.
- `--block-title-spacing-after` sets the room after the title.

{doc}`../reference/theme-tokens` lists the names of these tokens.
{doc}`../how-to-guides/style-blocks-in-a-theme` shows their defaults.

## Where the contract is applied

The anatomy contract is resolved by `resolveBlockAnatomy` in `@plone/helpers`.

It is consumed by:

- `BlockAnatomyPlugin` in `@plone/plate` for Plate.js blocks and registry-backed Plone blocks in Plate/Somersault rendering

This avoids duplicating class-name rules in individual blocks.

Somersault editor rendering goes through Plate and receives the same classes from `BlockAnatomyPlugin`.
Public rendering uses `SomersaultRenderer`, which uses the Plate renderer path and the same anatomy plugin contract.

## Plate.js block categories

Plate.js block categories are configured in `config.blocks.plateBlocksConfig`.

```ts
config.blocks.plateBlocksConfig = {
  p: {
    category: 'text',
    blockWidth: {
      defaultWidth: 'narrow',
      widths: ['narrow'],
    },
  },
  toc: {
    category: 'navigation',
    blockWidth: {
      defaultWidth: 'default',
      widths: ['layout', 'default', 'narrow'],
    },
  },
};
```

Registry-backed Plone blocks use the `category` from `config.blocks.blocksConfig`.

## Registry-backed Plone blocks in Plate

Registry-backed Plone blocks embedded in Plate use the `ploneBlock` node type.
The underlying Plone block type is stored in `@type`.

```ts
{
  type: 'ploneBlock',
  '@type': 'image',
  children: [{ text: '' }],
}
```

`BlockAnatomyPlugin` resolves this as block type `image`, not `ploneBlock`.

(block-anatomy-drag-wrapper-label)=

## The wrapper of a block in the editor

In the editor, drag and drop puts every block that can be dragged, and every block in a table cell, in two elements of its own.

```html
<div data-wrapped-block-type="h2">
  <div class="slate-blockWrapper">
    <h2 class="block block-h2 category-text" data-block-type="h2">...</h2>
  </div>
</div>
```

A wrapped block is no sibling of the next block, and it's always a first and a last child.
A rule about a block that follows another one, such as `h2 + p`, doesn't apply to it.
The published page has no wrapper.

The outer element says what it wraps, so a theme can write such a rule about the wrappers:

`data-wrapped-block-type`
:   The type of the block: the type of the Plate.js node, such as `p`, `h2`, or `table`, or the `@type` of a Plone block, such as `teaser`.
    It's the value that the block's own `data-block-type` has.
    Every wrapper has it, so `[data-wrapped-block-type]` selects the wrappers.
    That includes the wrapper of a block without a block config, which has no `data-block-type` itself.

`data-wrapped-list-style-type`
:   The list style type of a paragraph that is a list item, such as `disc` or `decimal`, as in the block's own `data-list-style-type`.
    Other blocks don't have it.

The following rules give a paragraph that follows a second level heading less room, in the published page and in the editor.

```css
h2 + .slate-p,
[data-wrapped-block-type='h2']
  + [data-wrapped-block-type='p']
  > .slate-blockWrapper
  > .slate-p {
  margin-block-start: 0.5rem;
}
```

Don't look into the wrapper with `:has()` to find out what it wraps, as in `:has(> .slate-blockWrapper > h2) + *`.
The browser then computes the styles of the whole page again after every change, which makes typing slow in a long page.

## Style fields are separate

Block anatomy controls DOM classes and data attributes.
Style fields control CSS custom properties.

For example:

- `BlockAnatomyPlugin` adds `.block.block-teaser.category-teaser`
- `StyleFieldsPlugin` adds styles such as `--theme-color` or `--block-width`

Keep these responsibilities separate when adding new styling behavior.

## Classname contract for themes

Block content is styled through plain CSS classnames, never through Tailwind utilities, so that any theme can style it, whether or not it uses Tailwind.
Themes rely on the following hooks, in both the Public UI and the editor.

| Hook | Added by | Example | Use |
|---|---|---|---|
| Block root | `BlockAnatomyPlugin` | `block block-<type> category-<category>`, `data-block-type`, `data-block-category` | The main hook for styling a block. |
| Plate node | Plate | `slate-p`, `slate-tr`, `slate-td`, `slate-a`, `slate-ploneBlock` | Nested nodes and inline elements, and telling Plate.js blocks from Plone blocks apart. |
| Inner part | Each block | `block-<type>__<part>` | Elements inside a block that aren't Plate nodes. |
| Variant | Data attributes | `data-align`, `data-style-*`, `data-list-style-type` | States and options. |
| Wrapper of a block in the editor | Drag and drop | `data-wrapped-block-type`, `data-wrapped-list-style-type` | Rules about a block that follows another one, see {ref}`block-anatomy-drag-wrapper-label`. |

The following rules apply to these hooks.

- The block type is used as is, without readable aliases, such as `block-p` or `block-code_block`.
  It matches `data-block-type` and the stored data.
- A Plate.js block and a Plone block may share a type name.
  Both then get `block-<type>`.
  Use `.block-<type>.slate-<type>` for the Plate.js one, `.block-<type>.slate-ploneBlock` for the Plone one, or `.block-<type>` for both.
- Inner parts use a BEM separator, `__`, because block types may already contain `-` or `_`.
  Nested Plate nodes keep their `slate-<type>` class and get no part class.
- Blocks share part names when the concept is the same, such as `__link`, `__item`, or `__image`.
- Variants are data attributes, not modifier classes.

Lists are paragraphs with a list style type.
Their root keeps `block-p`, gets `data-list-style-type`, and renders the parts `block-p__list`, on the `ul` or `ol` element, and `block-p__item`, on the `li` element.

The styles for these hooks live in each add-on's {file}`styles/content.css`.
See {doc}`/conceptual-guides/add-on-styles-loader` for how they're loaded and how to override them, and {doc}`/how-to-guides/style-blocks-in-a-theme` for every block's parts and tokens.

Two acceptance tests guard the contract in the public view: {file}`packages/plate/acceptance/tests/content-class-contract.test.ts` for the Plate.js blocks and {file}`packages/blocks/acceptance/tests/plone-blocks-class-contract.test.ts` for the Plone blocks.
They fail on any class outside the contract, such as a Tailwind utility.
When a new block or part needs styling, add its rules to the package's {file}`styles/content.css` and give its elements contract classnames.
