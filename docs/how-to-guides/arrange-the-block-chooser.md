---
myst:
  html_meta:
    'description': 'Set the sections, the order, and the most used blocks of the block chooser and the slash menu in Plone Aurora'
    'property=og:description': 'Set the sections, the order, and the most used blocks of the block chooser and the slash menu in Plone Aurora'
    'property=og:title': 'Arrange the block chooser'
    'keywords': 'Plone Aurora, Plate, block chooser, slash menu, groupBlocksOrder, blocksOrder, mostUsed, group, blocks, add-on'
---

# Arrange the block chooser

This guide shows how to choose the section where a block shows, the order of the sections, and the order of the blocks in them.

It applies to the block chooser, which the {guilabel}`+` between blocks opens, and to the slash menu, which {kbd}`/` opens.
They both have the same sections and blocks.

The configuration is in the registry, so it applies to every editor of the site.
To change the menu of a single editor, see {doc}`/development/editor-slash-menu`.

| To set                                     | Use                                      |
| ------------------------------------------ | ---------------------------------------- |
| The section of a block                     | `group`, in the block's configuration    |
| The sections, their names, and their order | `config.blocks.groupBlocksOrder`         |
| The order of the blocks in each section    | `config.blocks.blocksOrder`              |
| Whether a block is in "Most used"          | `mostUsed`, in the block's configuration |

The configuration of a Plone block is in `config.blocks.blocksConfig`, and the one of a Plate.js block, such as a paragraph or a grid, is in `config.blocks.plateBlocksConfig`.

## The default sections

| Section     | `id`       | Blocks                                                                              |
| ----------- | ---------- | ----------------------------------------------------------------------------------- |
| Most used   | `mostUsed` | The blocks with `mostUsed: true`: by default, "Text", "Image", "Teaser", and "Grid" |
| Blocks      | `common`   | The Plone blocks, and any block without a `group`                                   |
| Layout      | `layout`   | "Accordion", "Grid", "3 columns", and "Table of contents"                           |
| Text blocks | `text`     | "Text", the headings, the lists, "Blockquote", "Table", and the other text blocks   |

The `id` is what the configuration uses, and the name is what editors see: `common` is the section named "Blocks".
It has the same `id` as in Volto, so blocks made for Volto show in it.

A block shows only once: the ones in "Most used" don't show in their own section.
A section without blocks doesn't show.

## Choose the section of a block

Set `group` to the `id` of a section:

```ts
import type { ConfigType } from '@plone/registry';

export default function install(config: ConfigType) {
  config.blocks.blocksConfig.tabs = {
    id: 'tabs',
    title: 'Tabs',
    view: TabsView,
    edit: TabsEdit,
    icon: TabsIcon,
    group: 'layout',
  };

  return config;
}
```

The Plate.js blocks have a `group` too.
This example moves "Table" to "Layout":

```ts
config.blocks.plateBlocksConfig.table.group = 'layout';
```

The lists follow the `group` of `p`, because they are paragraphs with a list style, and "3 columns" follows the one of `column_group`.

A block without a `group`, or with one that `groupBlocksOrder` doesn't list, shows in "Blocks".
Blocks made for Volto have groups such as `media`: they show in "Blocks", unless you add that section.

`group` isn't `category`: `category` is for the styles of the block, and has no effect on the chooser.

## Add a section

Add an entry to `config.blocks.groupBlocksOrder`, in the place where the section goes.
This example adds a "Media" section after "Blocks", and moves the "Video" block to it:

```ts
const { blocks } = config;
const place = blocks.groupBlocksOrder.findIndex(({ id }) => id === 'common');

blocks.groupBlocksOrder.splice(place + 1, 0, { id: 'media', title: 'Media' });
blocks.blocksConfig.video.group = 'media';
```

To translate the name of the section, use a message in `title`, and add its `id` to the locales of your add-on:

```ts
{ id: 'media', title: { id: 'my-addon.blockGroups.media', defaultMessage: 'Media' } }
```

## Change the order of the sections

The sections show in the order of `config.blocks.groupBlocksOrder`.
This example moves "Text blocks" right after "Most used":

```ts
const order = ['mostUsed', 'text', 'common', 'layout'];

config.blocks.groupBlocksOrder.sort(
  (a, b) => order.indexOf(a.id) - order.indexOf(b.id),
);
```

Without the `mostUsed` entry, there's no "Most used" section, and its blocks show in their own sections.
If you remove any other entry, the blocks that have it as their `group` show in "Blocks".

## Change the order of the blocks

`config.blocks.blocksOrder` is a single list for all the sections.
Each section takes its blocks from it, in that order.
It doesn't move a block to another section.

It has the type of each block: the `id` of a Plone block, or the value of any other item, such as `p`, `h2`, `table`, or `grid`.
As it doesn't have the names of the blocks, the order is the same in every language.

This example puts a "Tabs" block before "Accordion", in "Layout":

```ts
const { blocksOrder } = config.blocks;

blocksOrder.splice(blocksOrder.indexOf('accordion'), 0, 'tabs');
```

The blocks that aren't in the list go last in their section, in the order they were registered.

## Set the most used blocks

Set `mostUsed` in the configuration of the block:

```ts
config.blocks.blocksConfig.listing.mostUsed = true;
config.blocks.plateBlocksConfig.table.mostUsed = true;
config.blocks.blocksConfig.teaser.mostUsed = false;
```

"Most used" follows `blocksOrder` too.
There's no usage data behind it: it's what the configuration says.

## While filtering

When editors type a filter, the matches show in a single list, without sections.
The text blocks go first, because they are quick to insert by typing.
