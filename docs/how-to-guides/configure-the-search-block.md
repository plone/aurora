---
myst:
  html_meta:
    'description': 'Configure the Search block of Plone Aurora: its layouts, its types of filters, and how it shows the results'
    'property=og:description': 'Configure the Search block of Plone Aurora: its layouts, its types of filters, and how it shows the results'
    'property=og:title': 'Configure the Search block'
    'keywords': 'Plone Aurora, blocks, search, filters, facets, layout, variations, blocksConfig'
---

# Configure the Search block

```{versionadded} 1.0.0-alpha.43

```

The Search block lets visitors search in a part of the site with a search field, filters, and a sort order.
This guide explains how the block works, and how an add-on extends it.

## The form of the block

The form has a group for each part of the block:

Where to search
: The criteria of the content that visitors search in.
Without criteria, the block searches the whole site.

Filters for visitors
: The filters, in the order that visitors see them.
To move one, drag it, or use its menu.
Only the types that suit the field are offered.
If visitors don't see a filter, for example because another one has the same field, its row says why.

Order
: The order that the results start with, and the indexes that visitors can sort by.

Results
: How the results look, the other views that visitors can switch to, how many results there are on a page, and how many there are at most.

Layout
: Where the filters are.

The preview in the editor follows each change.

## What a visitor can find

The `querystring` of the block says which content to search in.
What a visitor chooses only narrows it: a filter, a text, or an address never shows content outside the query of the block.
The server ignores the parameters of the address that don't belong to a filter of the block.

Plone lists the values of some indexes, such as the tags, only to users who are logged in.
For other visitors, the filter offers the values of the first 500 items that they find with the query of the block.

## The address of a search

Each search has an address, which visitors can bookmark and share:

```text
/publications?SearchableText=report&Subject=Finance&effective.from=2026-01-01&sort=-effective
```

`SearchableText`
: The text.

`<index>`
: A value of a filter.
It repeats for several values.

`<index>.from` and `<index>.to`
: The first and the last day of a filter by dates.
One of them is enough.

`sort`
: The index to sort by, with a `-` before it for descending order.

`view`
: The variation of the Listing block that shows the results, if it isn't the one of the block.
The page ignores a view that the block doesn't offer.

If a page has more than one Search or Listing block, each parameter ends in `_` and the ID of its block.

The addresses of Plone Volto, with a `query` parameter, work too.

The block works without JavaScript, because it's a form with the address of the page.

## Add a layout

The layouts are the variations of the block: `facetsRightSide`, the default, `facetsLeftSide`, and `facetsTopSide`.
To add one, register a variation whose `template` places the parts of the block.

```tsx
// my-addon/components/FiltersBelow.tsx
import type { SearchLayoutProps } from '@plone/types';

const FiltersBelow = ({ form, renderFilters, results }: SearchLayoutProps) => (
  <div className="my-addon-search">
    {form}
    {results}
    {renderFilters('side')}
  </div>
);

export default FiltersBelow;
```

`form`
: The search field and its button.
Render it always, because the filters belong to this form.

`renderFilters(placement)`
: The filters, as lists for `side`, or as a row of menus for `top`.
It's `null` if the block has no filters to show.

`results`
: The chosen filters, the number of results, the sort order, the results, and the pages.

```ts
// my-addon/index.ts
import type { ConfigType } from '@plone/registry';
import FiltersBelow from './components/FiltersBelow';

export default function install(config: ConfigType) {
  const { search } = config.blocks.blocksConfig;

  search.variations = [
    ...(search.variations ?? []),
    { id: 'filtersBelow', title: 'Filters below', template: FiltersBelow },
  ];

  return config;
}
```

## Add a type of filter

A filter has one of the types in `extensions.facetWidgets.types`:

| `id`                       | Shows                                                      | `kind`      |
| -------------------------- | ---------------------------------------------------------- | ----------- |
| `selectFacet`, the default | A menu, or a list if the visitor can choose several values | `values`    |
| `checkboxFacet`            | A list                                                     | `values`    |
| `daterangeFacet`           | Two dates                                                  | `dateRange` |
| `toggleFacet`              | One checkbox                                               | `boolean`   |

The `kind` says which values the filter has, and how the server searches with them.
The `template` renders the fields, inside a `fieldset` with the title of the filter.

This type shows the values as a row of buttons:

```tsx
// my-addon/components/ButtonsFacet.tsx
import type { SearchFacetTemplateProps } from '@plone/types';

const ButtonsFacet = ({
  facet,
  value,
  onChange,
  formId,
}: SearchFacetTemplateProps) => {
  const chosen = value as string[];

  return (
    <div className="my-addon-buttons">
      {facet.options.map((option) => (
        <label key={option.value}>
          <input
            type="checkbox"
            form={formId}
            name={facet.name}
            value={option.value}
            checked={chosen.includes(option.value)}
            onChange={(event) =>
              onChange(
                event.target.checked
                  ? [...chosen, option.value]
                  : chosen.filter((one) => one !== option.value),
              )
            }
          />
          {option.label}
        </label>
      ))}
    </div>
  );
};

export default ButtonsFacet;
```

Give each field the `name` of the filter and the `form`, so that the filter works without JavaScript.

`facet`
: The filter, with its `name` and, if its `kind` is `values`, its `options`.

`value`
: What the visitor chose: a list of values, `{ from, to }` with days such as `2026-01-31`, or a boolean, depending on the `kind`.

`onChange`
: Searches with the new value.

Register it in the configuration of the add-on:

```ts
const { search } = config.blocks.blocksConfig;

search.extensions?.facetWidgets?.types.push({
  id: 'buttonsFacet',
  title: 'Buttons',
  kind: 'values',
  template: ButtonsFacet,
});
```

The form offers the type for the indexes that suit its `kind`.

### Add settings to a type of filter

To let editors configure a type of filter, give it a `schemaEnhancer`.
It gets a schema without fields, the filter as `formData`, and `t` to translate the titles.
It returns the schema with the fields of the type, which the form shows under the ones that all the filters have.

```ts
search.extensions?.facetWidgets?.types.push({
  id: 'buttonsFacet',
  title: 'Buttons',
  kind: 'values',
  template: ButtonsFacet,
  schemaEnhancer: ({ schema }) => ({
    ...schema,
    fieldsets: [{ id: 'default', title: 'Default', fields: ['rounded'] }],
    properties: { rounded: { title: 'Round buttons', type: 'boolean' } },
  }),
});
```

The block stores the values in the filter, and the template reads them from `facet.settings`:

```tsx
const isRounded = !!facet.settings?.rounded;
```

A filter with a type that isn't registered shows as the default one, and keeps its type in the data of the block.

## Change how the results look

The results use the variations of the Listing block.
The block stores the `id` of one in `listingBodyTemplate`.
To add one, see {doc}`add-a-block-variation`.

Visitors can switch between the views in `availableViews`, a list of IDs, and the one of the block.
The switch shows if the site has at least two of them.

The name of a view is the `title` of the variation.
To translate it, add `blocks.search.views.<id>` to the translations of your add-on.

If the variation has a `schemaEnhancer`, the form of the Search block shows the settings that it adds while it's the view of the block.
The block stores them with its own settings, as Plone Volto does, and the template gets them in `data`, also when a visitor switches to the variation.
A setting with the name of one of the Search block, such as `facets`, doesn't show.

To style the block, see {doc}`style-blocks-in-a-theme`.
