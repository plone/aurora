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

## The order of the enhancers

The schema of a block goes through these steps:

1.  The block's `blockSchema`, with the **Variation** field if the block has more than one variation.
2.  The `schemaEnhancer` of the selected variation, or of the default one.
    See {doc}`add-a-block-variation`.
3.  The `schemaEnhancer` of the block.
4.  The Theme field, if the block offers one and doesn't have its own.
5.  The enhancers of the container that the block is in, such as a grid.
    See {doc}`/conceptual-guides/block-containers`.

The block settings, the validation of their fields, and the style fields all use the result.
A field that an enhancer adds with `styleField: true` is therefore rendered like one of the block's own.
See {doc}`configure-style-fields`.
