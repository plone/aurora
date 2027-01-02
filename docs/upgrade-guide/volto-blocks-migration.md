---
myst:
  html_meta:
    "description": "Migrate existing Volto blocks to the new Plate editor."
    "property=og:description": "Migrate existing Volto blocks to the new Plate editor."
    "property=og:title": "Volto blocks migration to Plate"
    "keywords": "Volto, Plone, frontend, React, Plone Aurora, Blocks, Migration"
---

# Volto blocks migration to Plone Aurora using Plate

Plone Aurora introduces the new {term}`Plate` editor, which also has an impact on existing Volto blocks.
While the Plate editor supports Volto blocks, the default selection of Plate plugins makes some blocks redundant.

When Plone Aurora loads a page made in Volto, it converts its blocks to the Plate editor.
The page in the backend doesn't change until an editor saves it.

## Blocks converted to Plate

| Volto block | Becomes | Not kept |
| --- | --- | --- |
| Text (`slate`) | Text nodes | |
| Title (`title`) | The title node | |
| Description (`description`) | A paragraph with the description | The link with the metadata field: later changes to one don't change the other |
| Grid (`gridBlock`) | A grid, with a column for each block | |
| Table (`slateTable`) | A table, with its first row as headers | The style and sorting settings, and the first row if the table hides its headers, which Volto doesn't show either |
| Table of contents (`toc`) | A table of contents | The levels, the variation, and the numbering |
| Accordion (`accordion`) of `@eeacms/volto-accordion-block` | An accordion | The title size, filter, icon position, and the add-on's own `styles.theme` |
| Code (`codeBlock`) of `@plonegovbr/volto-code-block` | A code block | The style and line number settings |

The blocks inside a grid or an accordion are converted too.

A converted block keeps its block theme, the one in its `theme` field.
If it becomes several nodes, such as the paragraphs of a text block, or a title above an accordion, each one gets the theme.

```{important}
Once an editor changes a page, the editor applies the rules of the grid and the accordion.
A block that they don't allow moves below them, and a heading inside an accordion panel becomes a paragraph.
Before you edit migrated pages, add the blocks that your site uses to `allowedBlocks`.
See {doc}`../how-to-guides/configure-grid-blocks`.
```

To keep using your own version of one of these blocks, register it in `blocksConfig` under the same `@type`.
To convert it in another way, see {doc}`../how-to-guides/add-editor-migration`.

## Width, alignment, and size

volto-light-theme stores the width, alignment, and size of a block in its `styles`.
Version 8 stores their names, for example `styles['blockWidth:noprefix']: 'narrow'`.
Versions 6 and 7 stored their CSS, for example `{ '--block-width': 'var(--narrow-container-width)' }`.

Plone Aurora moves the name of each one to the field `blockWidth`, `align`, or `size`, if the block offers that field and that value.
Every block has a width, and the image block also has an alignment and a size.
A valid value that the block already has in the field wins.

If your site has widths of its own, add them to `config.blocks.widths` with the same name and the same CSS as in Plone Volto.

An image, video, or map aligned `full` gets the full width, and one aligned `wide` gets the default width, unless it also stores a width.

An image aligned `left` or `right` gets the narrow width, as the text beside it, or the default width if its size is large.

Values that Plone Aurora doesn't know stay in `styles`, without effect.

## Blocks that Plone Aurora doesn't know

A registered block, such as an image or a listing, keeps working with its data.
A block that isn't registered, such as the one of an add-on that isn't installed, stays in the page.
The editor shows it as an unknown block, with its type, and visitors don't see it.
It works again once you register the block.

## Migrate the table of contents block

The Plate editor ships with a built-in table of contents (ToC) plugin that watches for headings and keeps the table of contents updated as the user types, making the old ToC block redundant.
The plugin detects the title block and all heading nodes (`h1` to `h6`).
Headings built into blocks are deliberately not supported anymore.

Existing ToC blocks become the one of the Plate editor.
The title of the block, if it shows one, becomes a paragraph in bold above it.
If you register a `toc` block in the configuration, the pages continue using the Volto block, but this is discouraged as to not mix the two variations.

Furthermore, since the ToC plugin only recognizes heading nodes and the title block, any block that renders a heading through its own schema should have that heading removed and replaced by a heading node in the Plate editor.

## Migrate the search block

A search block of Plone Volto works in Plone Aurora with its layout, its filters, its query, and its sort order.
Plone Aurora changes these settings when it loads the page:

| Plone Volto | Plone Aurora |
| --- | --- |
| `query` | `querystring`, as in the Listing block |
| `field` of a filter, an object or a text | The name of the index |
| `hidden` and `advanced` of a filter | One setting, `visibility` |
| `showSearchInput` and `showSearchButton` | Dropped: the block always has the search field and its button, also where Plone Volto hid them |
| `searchInputPrompt` and `searchButtonLabel` | Dropped: the block has its own, translated texts |
| `showSortOn` | Dropped: the sort order shows if the block has `sortOnOptions`. The migration removes them if Plone Volto didn't show them |

The block keeps `listingBodyTemplate`, and shows the results in the default variation of the Listing block if the site doesn't have that one.
It also keeps `availableViews`, and visitors can switch between the ones that the site has.
If Plone Volto had only one, it didn't show the switch, so the migration drops it.
The settings of a variation of the Listing block stay in the block, and the form shows them.

These things work in another way:

-   A filter applies at once, and a text with {kbd}`Enter` or the button.
-   A filter only narrows the query of the block, also when both use the same index.
-   A filter needs an index of its own.
    If two filters have the same one, the block shows the first.
-   A filter on an index that the query uses with an operation other than "any of" doesn't show.
-   The addresses are shorter.
    Links with the addresses of Plone Volto still work, with the same limits.

Types of filters and layouts of your own need to be ported.
See {doc}`../how-to-guides/configure-the-search-block`.
