---
myst:
  html_meta:
    "description": "Change the settings of an existing block in Plone Aurora with a schemaEnhancer"
    "property=og:description": "Change the settings of an existing block in Plone Aurora with a schemaEnhancer"
    "property=og:title": "Enhance the schema of a block"
    "keywords": "Plone Aurora, blocks, schemaEnhancer, composeSchema, blockSchema, settings, blocksConfig"
---

# Enhance the schema of a block

A project or an add-on can change the settings of a block that it doesn't own, without replacing its `blockSchema`.
Set a `schemaEnhancer` in the configuration of the block.
It works as in Volto.

## Add a field

The enhancer gets a copy of the block's schema, so it can change it, and returns the schema to use.
The following add-on adds a **Credit** field to the Image block.

```ts
// my-addon/index.ts
import { composeSchema } from '@plone/helpers';
import type { ConfigType } from '@plone/registry';
import type { SchemaEnhancerArgs } from '@plone/types';

const addCredit = ({ schema }: SchemaEnhancerArgs) => {
  schema.fieldsets[0].fields.push('credit');
  schema.properties.credit = { title: 'Credit', type: 'string' };
  return schema;
};

export default function install(config: ConfigType) {
  const { image } = config.blocks.blocksConfig;

  image.schemaEnhancer = composeSchema(image.schemaEnhancer, addCredit);

  return config;
}
```

`composeSchema()` applies the enhancers in order, each to the schema that the previous one returns.
Always compose yours with the one that is already there, even if the block has none now, so add-ons that change the same block don't overwrite each other.

The enhancer gets these arguments:

`schema`
:   A copy of the block's schema.

`formData`
:   The data of the block, so the schema can follow it.

`t`
:   Translates a message, as `t('my-addon.credit', { defaultValue: 'Credit' })`.
    It's only given in the editor, so call it as `t?.()`, with a fallback.

An enhancer that you move from Volto can't use `intl`, which Plone Aurora doesn't give it.
Use `t` instead.

The enhancer runs each time the block renders, in the editor and in the published page.
Keep it fast, and don't change anything outside the schema.

## Change a Plate.js block

A Plate.js block, such as a paragraph or a heading, has its `schemaEnhancer` in `config.blocks.plateBlocksConfig`.
The following example lets editors choose the tone of a paragraph.

```ts
const { plateBlocksConfig } = config.blocks;

const addTone = ({ schema }: SchemaEnhancerArgs) => {
  schema.fieldsets[0].fields.push('tone');
  schema.properties.tone = {
    title: 'Tone',
    default: 'calm',
    choices: [
      ['calm', 'Calm'],
      ['loud', 'Loud'],
    ],
    styleField: true,
  };
  return schema;
};

plateBlocksConfig.p = {
  ...plateBlocksConfig.p,
  schemaEnhancer: composeSchema(plateBlocksConfig.p?.schemaEnhancer, addTone),
};
```

The enhancer gets the `schema` option of the block's plugin, or an empty schema if it has none, and the Plate.js element as `formData`.
The editor and the published page both read it, so you set it once.
Register the definitions of the style fields that you add, as {doc}`configure-style-fields` explains.

The sidebar shows the fields for a block at the top level of the page.
A block with its own settings form, such as the grid and the accordion, only shows the fields of the Layout and Appearance sections that an enhancer adds or changes.
Its style fields are rendered in any case.

## The order of the enhancers

The schema of a Plone block goes through these steps:

1.  The block's `blockSchema`, with the **Variation** field if the block has more than one variation.
2.  The `schemaEnhancer` of the selected variation, or of the default one.
    See {doc}`add-a-block-variation`.
3.  The `schemaEnhancer` of the block.
4.  The Theme field, if the block offers one and doesn't have its own.
5.  The enhancers of the container that the block is in, such as a grid.
    See {doc}`/conceptual-guides/block-containers`.

A Plate.js block goes through the same steps, without the variations, and starts from its plugin's `schema` option.

The block settings, the validation of their fields, and the style fields all use the result.
A field that an enhancer adds with `styleField: true` is therefore rendered like one of the block's own.
See {doc}`configure-style-fields`.
