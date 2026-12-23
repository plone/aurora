---
myst:
  html_meta:
    "description": "Add a variation to a block in Plone Aurora, such as another way to show the items of a listing"
    "property=og:description": "Add a variation to a block in Plone Aurora, such as another way to show the items of a listing"
    "property=og:title": "Add a variation to a block"
    "keywords": "Plone Aurora, blocks, variations, listing, template, blocksConfig"
---

# Add a variation to a block

A variation is another way to show the same block.
Editors choose one in the **Variation** field of the block's settings, and the block renders the variation's `template`.
An add-on adds a variation to a block that supports them without replacing the block.

This guide adds a variation to the Listing block that shows its items as cards.
It also explains how to support variations in your own block.

## Write the template

The template of a Listing variation is a React component that renders the items.
The block itself renders the headline, the message without results, and the pages.

```tsx
// my-addon/components/CardsTemplate.tsx
import type { ListingTemplateProps } from '@plone/types';
import ListingItemLink from '@plone/blocks/Listing/ListingItemLink';

const CardsTemplate = ({
  items,
  titleTag: TitleTag,
  anchorId,
  isEditMode,
}: ListingTemplateProps) => (
  <ul id={anchorId} className="my-addon-cards">
    {items.map((item) => (
      <li key={item['@id']} className="my-addon-cards__card">
        <TitleTag>
          <ListingItemLink item={item} isEditMode={isEditMode} />
        </TitleTag>
        {item.description && <p>{item.description}</p>}
      </li>
    ))}
  </ul>
);

export default CardsTemplate;
```

It gets these props:

`items`
:   The results to show.
    There is always at least one.

`data`
:   The data of the block.

`titleTag`
:   The heading level for the titles of the items, `h3` or `h4`, which follows the headline's.

`anchorId`
:   The `id` that the links to the other pages of the listing point to.
    Set it on the first element that the template renders.
    It's `undefined` when the headline has it.

`isEditMode`
:   Whether the block is in the editor.
    `ListingItemLink` uses it to render the title without a link there, so that a click doesn't leave the page.

## Register the variation

Add the variation to the `variations` of the block, in the configuration of your add-on.
Keep the existing ones.

```ts
// my-addon/index.ts
import type { ConfigType } from '@plone/registry';
import CardsTemplate from './components/CardsTemplate';

export default function install(config: ConfigType) {
  const { listing } = config.blocks.blocksConfig;

  listing.variations = [
    ...(listing.variations ?? []),
    { id: 'cards', title: 'Cards', template: CardsTemplate },
  ];

  return config;
}
```

`id`
:   The value that the block stores in its `variation` field.
    Don't change it once content uses it.

`title`
:   The name that editors see.

`template`
:   The component that renders the variation.

`isDefault`
:   Whether it's the default variation.
    Set it on one variation only.

To make your variation the default one, move `isDefault` to it.
Every block that doesn't store a variation then shows it.

To document the variation for the `@blocks-schema` endpoint, see {doc}`document-blocks`.

## Which variation a block shows

The editor and the published page choose the variation in the same way:

1.  The variation whose `id` is the `variation` of the block.
2.  The default variation, when the block has no `variation`, or has one that isn't registered.

A block only stores a `variation` after an editor chooses one.
A block with a variation that isn't registered keeps it in its data, and the **Variation** field shows its ID until an editor chooses another one.

## Support variations in your own block

Declare the variations in the configuration of the block, and mark one as the default.

```ts
config.blocks.blocksConfig.quote = {
  // ...
  variations: [
    { id: 'plain', title: 'Plain', isDefault: true, template: PlainQuote },
    { id: 'boxed', title: 'Boxed', template: BoxedQuote },
  ],
};
```

The settings of a block with more than one variation have the **Variation** field first.
You don't need to add it to the `blockSchema`.
If the schema already has a `variation` field, the block keeps that one.

The `view` and the `edit` of the block get the resolved variation in their `variation` prop.
Render its `template` with the props that your templates need.

```tsx
import type { BlockViewProps } from '@plone/types';

const QuoteView = ({ data, variation }: BlockViewProps) => {
  const Template = variation?.template;
  return Template ? <Template data={data} /> : null;
};
```

Outside a block, `resolveBlockVariation(blockConfig, data)` from `@plone/helpers` returns the same variation.

## Give a variation its own settings

A variation can change the settings of the block while it's selected, with a `schemaEnhancer`.
It gets a copy of the block's schema and the data of the block, and returns the schema to use.

```ts
import type { SchemaEnhancerArgs } from '@plone/types';

const cardsSchemaEnhancer = ({ schema }: SchemaEnhancerArgs) => {
  schema.fieldsets[0].fields.push('columns');
  schema.properties.columns = {
    title: 'Columns',
    type: 'integer',
    default: 3,
  };
  return schema;
};

listing.variations = [
  ...(listing.variations ?? []),
  {
    id: 'cards',
    title: 'Cards',
    template: CardsTemplate,
    schemaEnhancer: cardsSchemaEnhancer,
  },
];
```

The template finds the value in `data.columns`.
The block keeps the value when an editor chooses another variation, but its settings don't show it.

To change the settings whatever the variation is, see {doc}`enhance-a-block-schema`.

## Move a Listing variation from Volto

Plone Aurora stores the choice in the same `variation` field as Volto, so content keeps it if you register a variation with the same `id`.
The template needs these changes:

-   Volto passes the fields of the block as props, such as `headline`.
    In Plone Aurora, they're in `data`.
-   Replace `ConditionalLink` with `ListingItemLink`.
-   Set `anchorId` on the first element.

The Listing block of Volto has an `imageGallery` variation, which Plone Aurora doesn't have.
A listing that uses it shows the default variation, until you register one with that `id`.
