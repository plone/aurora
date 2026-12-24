---
myst:
  html_meta:
    "description": "How the unified block editor works in Plone Aurora"
    "property=og:description": "How the unified block editor works in Plone Aurora"
    "property=og:title": "The unified block editor"
    "keywords": "Plone Aurora, editor, Plate.js, blocks, Slate, Somersault, frontend, Plone"
---

# The unified block editor

Plone Aurora replaces the classic block editor (the _Pastanaga editor_ used in Volto) with a single [Plate.js](https://platejs.org/) editor instance that owns the entire page content.
This document explains the architecture behind that editor, how content is stored, and how existing Plone blocks keep working inside it.

```{warning}
The unified editor is under active development.
The internal names and data shapes described here may still change before Plone Aurora reaches a stable release.
```

## Motivation

In Volto, the editing surface is split across two different models.
Each text-based block instantiates its own [Slate](https://docs.slatejs.org/) editor, while non-text blocks (image, listing, custom blocks, and so on) live outside Slate and are managed by the block engine.
This split has structural costs: two mental models and rendering pipelines, selection state that is hard to coordinate across blocks, awkward keyboard navigation between blocks, and a per-instance performance overhead in large documents.

Plone Aurora unifies both models into one editor tree.
A single Plate editor holds the whole page, text is edited as Plate.js blocks, and existing Plone blocks are mounted as nodes inside the same tree.
There is no longer a separation between "editor text content" and "content blocks".

## The single editor tree

The editor is provided by the `@plone/plate` package, Plone Aurora's Plate.js-based block editor.
One editor instance is initialized at the page level and renders every block, so the document is a single tree:

```text
Page content
└── Plate editor
    ├── title        (Plate.js block)
    ├── p            (Plate.js block)
    ├── ploneBlock   (wrapped image block)
    ├── ploneBlock   (wrapped listing block)
    └── ...
```

Nodes come in two kinds:

Plate.js blocks
:   Text-based content such as the document `title`, paragraphs (`p`), and headings.
    These are edited directly by Plate using the Slate data model.

Wrapped Plone blocks
:   Any registered block (image, listing, teaser, or a custom add-on block) mounted as a node of type `ploneBlock`.
    A generic adapter plugin renders these nodes by delegating to the block's existing `edit` and `view` components from the configuration registry, so the block's schema, configuration, and components remain unchanged.

Because both kinds share one editor, the document has a single selection model, a unified undo/redo stack, and consistent keyboard navigation across all blocks.

## The Plone block adapter

The bridge between Plate and the Plone block ecosystem is the _Plone block adapter_ plugin (`PloneBlockAdapterPlugin`), which registers a void element node of type `ploneBlock`.

For each wrapped node, the adapter:

- Reads the node's `@type` and looks up the matching block in `config.blocks.blocksConfig`.
- Renders the block's existing `edit` component in the editor (or its `view` component in the renderer), passing the familiar block props: `data`, `block`, `selected`, `setBlock`, `onChangeBlock`, `onSelectBlock`, and `blocksConfig`.
- Maps changes from the block back into the Plate tree, keeping the node's data (everything except the internal `type`, `id`, and `children` fields) in sync with the block's data.

A companion keyboard plugin handles caret movement in and out of these void nodes, so pressing {kbd}`Enter`, {kbd}`ArrowUp`, or {kbd}`ArrowDown` moves between wrapped blocks and Plate.js text blocks as a user would expect.

The consequence is that **existing blocks require no changes**.
Add-on authors keep writing blocks against the standard Plone block API and schema; the adapter is what makes them Plate.js nodes.

## Data model

The unified content is stored inside the standard `blocks` mapping, as a _region_.
The page body is the `main` region.
The key of a region is its name, and its `@type`, `plate`, names the format of its value.

```json
{
  "blocks": {
    "main": {
      "@type": "plate",
      "value": [
        {
          "type": "title",
          "children": [{ "text": "Welcome to Plone" }]
        },
        {
          "type": "ploneBlock",
          "@type": "image",
          "url": "/image-1.jpg",
          "alt": "Image-1.jpg",
          "blockWidth": "default",
          "children": [{ "text": "" }]
        },
        {
          "type": "p",
          "children": [{ "text": "" }]
        }
      ]
    }
  }
}
```

The `main` entry follows the same shape as any other block: it has an `@type` and a `value`.
Regions are not listed in `blocks_layout`: a region is found by its name, and code that processes regions, such as the backend indexers, finds them by their `plate` type.
The backend processes `plate` regions since `plone.restapi` 10.3.0.
The `value` holds the entire Plate editor value as an ordered array of nodes:

- **Plate.js text nodes** use a Plate `type` (`title`, `p`, and so on) and Slate-style `children`.
- **Wrapped Plone blocks** use `type: "ploneBlock"`, carry the original block data verbatim (`@type` and all its fields), add a computed `blockWidth`, and include an empty `children` array because the node is a void element.

```{note}
The wrapped-block node uses `type: "ploneBlock"`.
The original PLIP proposal used a placeholder `type` of `"unknown"`; the implemented adapter uses `ploneBlock` (the value of `PLONE_BLOCK_TYPE`).
```

## Where content is normalized

Plone content authored with the classic editor does not yet contain a `main` region, so Plone Aurora builds it.
Normalization is a **server-side concern**: the app assembles and normalizes the unified value once, on the server, and hands the editor and renderer already-migrated data.

This runs in the request middleware of `@plone/aurora` ([`src/app/middleware.server.ts`](https://github.com/plone/aurora/blob/main/packages/aurora/src/app/middleware.server.ts)), which calls `migrateContent` on every fetched content object.
The process is:

1. **Upgrade older shapes.** The registered `contentMigration` utilities run over the whole content. The built-in `contentMigrationSomersaultRegion` renames the `__somersault__` block, the shape stored by earlier versions of Plone Aurora, to the `main` region with the `plate` type. The editor saves the whole `blocks` field, so a page keeps the new shape once it is edited.
2. **Skip if already migrated.** If the content already has a `main` region, it is returned untouched. This keeps the operation idempotent and lets migrated and legacy content coexist during the transition.
3. **Assemble the value.** The blocks are read in the order given by `blocks_layout.items`, and each block is converted into one or more Plate nodes by a chain of registered `somersaultBlockMigration` utilities — for example mapping a `title` block to the metadata title, passing through legacy Slate `value` arrays, and wrapping any registered block into a `ploneBlock` node.
4. **Normalize the whole value.** A chain of `somersaultMigration` utilities then runs over the assembled value to convert legacy Slate shapes to Plate standards: bold, italic, strikethrough, links, lists, and block widths.

The individual conversions are pure helpers exported from `@plone/plate/migrations`, so the same logic can run in an upgrade step or a one-time content transformation rather than only at request time.

The one case the server cannot cover is content pasted directly out of a legacy `volto-slate` editor.
That is handled on the client by a single paste plugin (`LegacyPastePlugin`), wired into the editor presets only, which runs the same static migrations on the incoming fragment.

## The initial document

A new item, or an existing item whose `main` region is empty, needs a document for the editor to start with.
Plone Aurora takes the first of these that gives one:

1.  The `main` region of the default of the `blocks` field in the content type's schema.
2.  The content type's entry in `config.blocks.initialBlocks`.
3.  A title and an empty paragraph.

{doc}`/how-to-guides/set-initial-blocks` shows how to configure it.
The design follows these decisions.

The backend wins.
:   A default in the content type's schema belongs to the site, and a site administrator can change it without a new release of the frontend.
    The configuration is the fallback for a backend that gives no default.
    Volto uses the same order.

The configuration is a Plate document.
:   `config.blocks.initialBlocks` holds the nodes that the `main` region stores, so what you configure is what the editor starts with, and what gets saved.
    Plone blocks are `ploneBlock` nodes in it, as in any document.
    Volto's shape, a list of blocks, would put a conversion between what you write and what the editor starts with.
    Plone Aurora ignores a Volto-shaped entry, with a warning, rather than guess at it.

Backend defaults are not converted.
:   Plone Aurora reads a default in the schema only if it already has a `main` region, and ignores one in Volto's shape, such as the layout editor of Volto saves.
    The request middleware normalizes the content it fetches, but not the schema, which the add and edit routes request themselves.
    Converting the schema's default belongs with the rest of the data from the backend, so it is left for later, rather than done by the editor.
    Until then, write a Volto layout again in `config.blocks.initialBlocks`.

It applies to an empty edit too.
:   An item without a document, such as one created through the REST API, starts like a new one, instead of with an empty title and paragraph.
    An item that has a document always keeps it.

## Editor and renderer presets

`@plone/plate` composes its behavior into _presets_ — named editor configurations for a given use case.
Two presets back the unified editor:

`somersault-editor`
:   The editing configuration used in the CMS UI.
    It includes the block editor kit, the `title` block, the Plone block adapter, and the keyboard plugin.
    It is consumed by `@plone/cmsui` to power the `add` and `edit` routes through its `BlocksEditor` component, which reads and writes the `main` region.

`somersault-renderer`
:   A read-only configuration used to display content.
    It is consumed by `@plone/layout` through its `SomersaultRenderer` component, which renders the `main` region for the public view.

The `title` node is kept in sync with the content's `title` metadata field, so editing the title in the document and editing it as metadata stay consistent.

## Backward compatibility

The design preserves the existing block contract:

- Block schemas and their `edit`/`view` components remain unchanged.
- Slate and Plate share the same underlying data model, so legacy text requires only structural transformation, not a semantic rewrite.
- The migration is additive: the `main` region is derived from the existing blocks while the original data stays in place, so the change is transparent to add-ons.

```{seealso}
For the full rationale, the migration strategy, and the roadmap, see the PLIP [Unified Block Editor in Plone 7 using Plate.js](https://github.com/plone/aurora/issues/50).
For how the classic Volto editor differs from Plone Aurora more broadly, see {doc}`aurora-vs-volto-differences`.
```
