---
myst:
  html_meta:
    'description': 'How to add a migration that shapes content for the unified editor in Plone Aurora'
    'property=og:description': 'How to add a migration that shapes content for the unified editor in Plone Aurora'
    'property=og:title': 'Add an editor content migration'
    'keywords': 'Plone Aurora, editor, Plate.js, Somersault, migration, blocks, utilities, server'
---

# Add an editor content migration

The {doc}`unified editor <../conceptual-guides/unified-editor>` stores the whole page as a single Plate value in the `main` region of the `blocks` field.
When content authored with the classic editor is fetched, Plone Aurora assembles and normalizes that value on the server.
This guide shows how to extend that process with your own migrations, for example to support a custom legacy block or to normalize a legacy text shape.

```{seealso}
For the architecture behind the editor and where this process runs, see {doc}`../conceptual-guides/unified-editor`.
For the general utility API used here, see {doc}`register-and-retrieve-utilities`.
```

## The migration utility types

Before anything else, the `contentMigration` utilities run over the whole content, in place.
They upgrade content stored in an older shape.
The built-in `contentMigrationSomersaultRegion` renames the `__somersault__` block of earlier Plone Aurora versions to the `main` region.
Add one when a future change of the stored shape needs the same treatment.

Then, building the editor value is a two-phase pipeline, and there is one migration type for each phase.
Legacy content is stored as a **map of blocks** plus a separate **layout order** (`blocks_layout.items`), but the editor needs a **single flat, ordered list of nodes**.
`migrateContent` runs the phases strictly in order:

1. **Assembly** — all `somersaultBlockMigration` utilities run first, one pass per legacy block in `blocks_layout.items` order, producing the assembled `main` value (the flat node list).
2. **Normalization** — only then do all `somersaultMigration` utilities run, each over that **entire assembled value**.

So block migrations never see the final value, and value migrations never see individual blocks — a value migration always operates on the complete list already produced by the assembly phase.

`somersaultBlockMigration` — the **assembly** phase
: Answers the question: _"given this stored block, what node(s) should appear in the editor, and where?"_
It runs once per legacy block, in `blocks_layout.items` order, and works at the **block boundary**: it receives one block (with its `blockId` and the full `content`) and returns the Plate node(s) that block becomes.
This is where the block map turns into an ordered node list.

`somersaultMigration` — the **normalization** phase
: Answers the question: _"given nodes that are already in the tree, is their internal shape correct?"_
It runs once over the **whole assembled value**, ignores block boundaries, and fixes **cross-cutting** shapes that can appear inside any node — regardless of which block produced them.
The built-in ones convert legacy Slate shapes (bold, italic, strikethrough, links, lists, block widths) to Plate standards.

### Which one should I write?

Use the phase distinction to decide:

- Write a **block migration** when your concern is a **whole block** — a block type that has no representation in the editor yet, or one that should map to a Plate.js node instead of a wrapped block. You need the block boundary (its `@type`, `blockId`, or content metadata) to do the job.
- Write a **value migration** when your concern is a **shape inside nodes** that should be fixed **everywhere it occurs** — a legacy mark, an inline element, an attribute — independent of which block it came from. You only need the nodes, not the blocks.

A rule of thumb: if you find yourself branching on `block['@type']`, you want a block migration. If you find yourself walking the node tree looking for a `type` or a property, you want a value migration.

Both run server-side only. `migrateContent` is idempotent: if the content already has a `main` region, it is returned untouched.

### Migrate content that you load yourself

The middleware migrates the content of the request.
If a loader gets other content, for example an old version of a page, run the same migrations on it with the `migrateContent` utility:

```ts
import config from '@plone/registry';

const { data: content } = await cli.getHistoryVersion({ path, version });

config.getUtility({ name: 'default', type: 'migrateContent' }).method(content);
```

It changes the content in place, and returns it.
`@plone/aurora` registers it on the server only, so call it in a loader or an action, not in a component.

### The default core pipeline

The migrations Plone Aurora registers by default (in the [`migrations`](https://github.com/plone/aurora/tree/main/packages/aurora/src/app/config/server/migrations) folder of `@plone/aurora`) are a good illustration of the two phases.
They run in this registration order.

**Assembly** — the `somersaultBlockMigration` utilities, offered every block in `blocks_layout.items` order:

1. `somersaultBlockMigrationTitle` — turns the `title` block into a Plate.js `title` node, using the content's `title` metadata as its text.
2. `somersaultBlockMigrationLegacyValue` — passes through the `value` array of a legacy text block (already Slate nodes) into the editor value, and gives each node the `theme` of the block.
3. `somersaultBlockMigrationVoltoCodeBlock` — turns the `codeBlock` block of the Volto add-on `@plonegovbr/volto-code-block` into a Plate.js `code_block` node, with one `code_line` per line of code, followed by its caption as paragraphs. It leaves the block alone when an add-on registers a `codeBlock` block in `blocksConfig`.
4. `somersaultBlockMigrationDescription` — turns the `description` block into a paragraph, with the content's `description` metadata as its text.
5. `somersaultBlockMigrationVoltoTable` — turns the `slateTable` block into a Plate.js `table` node.
6. `somersaultBlockMigrationVoltoToc` — turns the `toc` block into a Plate.js `toc` node.
7. `somersaultBlockMigrationVoltoGrid` — turns the `gridBlock` block into a Plate.js `grid` node, and migrates the blocks inside it.
8. `somersaultBlockMigrationVoltoAccordion` — turns the `accordion` block of the Volto add-on `@eeacms/volto-accordion-block` into a Plate.js `accordion` node, and migrates the blocks inside it.
9. `somersaultBlockMigrationUnknown` — wraps any other registered block (image, listing, teaser, custom blocks) into a `ploneBlock` node, preserving its data. It computes its `blockWidth`, and moves the style fields that volto-light-theme stores in `styles`, such as `styles['align:noprefix']`, to the top level of the node.

The migrations 3 to 8 leave a block alone when an add-on registers a block with the same `@type` in `blocksConfig`.
See {doc}`../upgrade-guide/volto-blocks-migration` for what each one keeps.

Because each block is offered to all of them, and each returns `[]` when it does not apply, every block is handled by at most one of them.
A block that none of them handles, such as one of an add-on that isn't installed, becomes a `ploneBlock` node too, with its data.
The editor shows it as an unknown block, and visitors don't see it.
The result is the assembled `main` value.

**Normalization** — the `somersaultMigration` utilities, each run over that whole assembled value, in order:

1. `somersaultMigrationLegacyBold`
2. `somersaultMigrationLegacyItalic`
3. `somersaultMigrationLegacyStrikethrough`
4. `somersaultMigrationLegacyLinks`
5. `somersaultMigrationLegacyLists`
6. `somersaultMigrationBlockWidths`

Each converts one legacy Slate shape (bold, italic, strikethrough, links, lists, block widths) to its Plate standard, wherever it appears in the tree.
Your own migrations are appended to these chains, so by default they run after the core ones.

## Where to register migrations

Migrations are registered from server-side configuration.
The built-in ones live in the [`src/app/config/server/migrations`](https://github.com/plone/aurora/tree/main/packages/aurora/src/app/config/server/migrations) folder of `@plone/aurora`, with one module for each type:

- `content.server.ts`: the `contentMigration` utilities.
- `blocks.server.ts`: the `somersaultBlockMigration` utilities.
- `value.server.ts`: the `somersaultMigration` utilities.

`src/app/config/server/migrations.server.ts` installs them in that order, and is installed from `src/app/config/server.server.ts`.
You can add your own there, if you are working in Plone Aurora core, or register them from an add-on's server-side configuration.

Because utilities registered later under the same `name` override earlier ones, an add-on can also replace a built-in migration by reusing its `name`.

## Add a `somersaultBlockMigration`

A block migration converts one legacy block into one or more Plate nodes.
It returns an array of nodes.
Return `[]` for blocks it does not handle, since every registered block migration is offered every block.
Return `null` to leave a block out on purpose: with `[]`, the page keeps it as an unknown block.

The utility method receives:

- `block` — the block's data (`Record<string, unknown>`), including its `@type`.
- `blockId` — the block's key in `blocks`.
- `content` — the full content object, useful for reading metadata.
- `migrateBlock` — a function that takes a block and its ID, and returns its nodes, for the blocks inside a container block.

For example, to convert a `callToAction` block into a Plate.js paragraph:

```ts
import config from '@plone/registry';
import type { SomersaultBlockMigrationArgs } from '../types';

config.registerUtility({
  name: 'somersaultBlockMigrationCallToAction',
  type: 'somersaultBlockMigration',
  method: ({ block }: SomersaultBlockMigrationArgs) =>
    block['@type'] === 'callToAction'
      ? [
          {
            type: 'p',
            children: [
              { text: typeof block.text === 'string' ? block.text : '' },
            ],
          },
        ]
      : [],
});
```

```{note}
Registered Plone blocks do not need a dedicated block migration.
The built-in `somersaultBlockMigrationUnknown` already wraps any block present in `blocksConfig` into a `ploneBlock` node, preserving its data.
Write a block migration only for legacy shapes that are not registered blocks, or when you need to produce a Plate.js node instead of a wrapped block.
```

## Add a `somersaultMigration`

A value migration normalizes the assembled value.
It receives the full `value` (and the `content`), and returns the transformed value.
Keep it a pure function of its input.

For example, to convert a legacy `highlight` mark node into a Plate `highlight` text property:

```ts
import config from '@plone/registry';
import type { Value } from '@plone/plate/components/editor';
import type { SomersaultMigrationArgs } from '../types';

const migrateHighlight = (value: Value): Value =>
  value.map((node) => {
    if ((node as any).type === 'highlight') {
      return {
        ...node,
        children: (node as any).children.map((child: any) => ({
          ...child,
          highlight: true,
        })),
      };
    }
    return node;
  });

config.registerUtility({
  name: 'somersaultMigrationHighlight',
  type: 'somersaultMigration',
  method: ({ value }: SomersaultMigrationArgs) => migrateHighlight(value),
});
```

For non-trivial transformations, prefer a reusable pure helper (as the built-in migrations do with `@plone/plate/migrations`) so the same logic can also run in an upgrade step or a one-time content transformation, not only at request time.

## Order matters

Utilities of the same type run in registration order:

- Block migrations are each offered every block; a block can be picked up by more than one, and their returned nodes are appended in order.
- Value migrations are chained, each receiving the output of the previous one, so a later normalizer sees the result of the earlier ones.

Register your migrations after the built-in ones if they depend on the standard normalization having already run.
