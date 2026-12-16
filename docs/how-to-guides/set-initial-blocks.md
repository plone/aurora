---
myst:
  html_meta:
    "description": "Set the blocks that a new item of a content type starts with in Plone Aurora"
    "property=og:description": "Set the blocks that a new item of a content type starts with in Plone Aurora"
    "property=og:title": "Set the initial blocks of a content type"
    "keywords": "Plone Aurora, Plate, initial blocks, initialBlocks, content type, default blocks"
---

# Set the initial blocks of a content type

This guide explains how to choose the blocks that a new item of a content type starts with in the editor.

By default, the editor of Plone Aurora starts a page with a title and an empty paragraph.
You can give each content type its own starting document in `config.blocks.initialBlocks`.

## Where the initial blocks come from

When the editor opens an item whose `main` region is empty, it starts with the first of these that gives a value:

1.  The `main` region of the default of the `blocks` field in the content type's schema, which the backend sends.
2.  The content type's entry in `config.blocks.initialBlocks`.
3.  A title and an empty paragraph.

This applies to the add form of a new item, and to the edit form of an existing item that has no document yet.
An item that already has a document keeps it.

## Configure the initial blocks

In the configuration of your add-on, set `config.blocks.initialBlocks` to an object whose keys are content types, and whose values are Plate documents: the nodes that the `main` region stores.

```ts
import type { ConfigType } from '@plone/registry';

export default function install(config: ConfigType) {
  config.blocks.initialBlocks = {
    ...config.blocks.initialBlocks,
    Document: [
      { type: 'title', children: [{ text: '' }] },
      {
        type: 'ploneBlock',
        '@type': 'image',
        children: [{ text: '' }],
      },
      { type: 'p', children: [{ text: 'My default text' }] },
    ],
  };

  return config;
}
```

Write the nodes as the `main` region stores them:

- Elements, such as paragraphs and headings, have the element's ID as their `type`.
- Plone blocks are nodes of type `ploneBlock`, with the block's ID as their `@type`, and their data next to it.
- Every node has `children`, and a node without text has one empty text node, `[{ text: '' }]`.

The data model section of {doc}`/conceptual-guides/unified-editor` shows a complete document.

The editor writes the item's title into the first `title` node, if it has no text.
A document has a single `title` node: the editor removes any other.

## Move the initial blocks from Volto

Volto's `config.blocks.initialBlocks` takes a list of block types, or of block data with an `@type`.
Plone Aurora does not read that shape: it ignores the entry, and writes a warning to the server's log.

Write each block as a node instead:

`{ '@type': 'title' }`
:   `{ type: 'title', children: [{ text: '' }] }`

`{ '@type': 'slate', value: [...] }`
:   The nodes in `value`.
    Write marks and links in Plate's shape, for example `{ text: 'bold', bold: true }` instead of a `strong` element.
    {doc}`/reference/slate-to-plate-converters` lists the differences.

`{ '@type': 'image', url: '...' }`
:   `{ type: 'ploneBlock', '@type': 'image', url: '...', children: [{ text: '' }] }`

Volto's `fixed` and `required` flags have no equivalent in Plone Aurora.

The layout editor of Volto's content types control panel saves the blocks of a content type in its schema, in Volto's shape.
Plone Aurora does not convert them, and ignores a default without a `main` region.
To keep such a layout, write it in `config.blocks.initialBlocks`.

`initialBlocksFocus` sets where the editor places the cursor when a new item starts: the type of a node, such as `title`, or the `@type` of a Plone block.
Set it with `config.setContentType`, as {doc}`/how-to-guides/configure-a-content-type` shows.

```{seealso}
{doc}`/conceptual-guides/unified-editor` explains how the editor stores a page, and why the initial blocks work this way.
{doc}`/how-to-guides/configure-a-content-type` sets the initial blocks with the rest of a content type's configuration.
```
