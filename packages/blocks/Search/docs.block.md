---
block: search
---

Lets visitors search in a part of the site, or in all of it, with a search field, filters, and a sort order. The results update as the visitor searches, and each search has its own address. To show a list that visitors don't search in, use a listing instead.

The block searches in the content that its query finds. What the visitor chooses only narrows that query. The criteria and the indexes that a site supports depend on its configuration, so get them from the `@querystring` endpoint of the Plone REST API. The server runs the search when it renders the page, so don't store the resulting `items`, `pagination`, and `search`.

### Fields

- `headline`, `headlineTag` (`h2` or `h3`): optional heading above the block.
- `querystring`: optional object with the content to search in, the same as in a listing: `query`, `sort_on`, `sort_order`, `b_size`, and `limit`. Without it, the block searches the whole site.
- `variation`: where the filters are. `facetsRightSide`, the default, `facetsLeftSide`, or `facetsTopSide`, as a row of menus.
- `facetsTitle`: optional title of the filters, "Filters" by default.
- `facets`: optional list of filters, each an object with:
  - `@id`: a unique identifier.
  - `title`: the name of the filter.
  - `field`: the index that it filters, such as `portal_type`, `Subject`, or `effective`. Each one needs an index of its own.
  - `type`: `selectFacet`, a menu, which is the default; `checkboxFacet`, a list; `daterangeFacet`, two dates, for a date index; or `toggleFacet`, a yes or no, for a boolean index.
  - `multiple`: whether the visitor can choose several values, for the first two types.
  - `visibility`: `always`, the default; `advanced`, under "More filters"; or `hidden`, only for links to the page.
- `sortOnOptions`: optional list of the indexes that visitors can sort by, such as `["effective", "sortable_title"]`. Without it, the block has no sort order to choose.
- `showTotalResults`: whether to show the number of results, `true` by default.
- `listingBodyTemplate`: how the results are shown, one of the variations of the listing block. Without it, or with one that the site doesn't have, the block uses the default one.
- `availableViews`: optional list of other variations of the listing block that visitors can switch to, such as `["summary"]`. The settings that the chosen variation has are stored in the block too.

### Example

```json
{
  "@type": "search",
  "headline": "Publications",
  "variation": "facetsLeftSide",
  "querystring": {
    "query": [
      {
        "i": "path",
        "o": "plone.app.querystring.operation.string.absolutePath",
        "v": "/publications"
      }
    ],
    "sort_on": "effective",
    "sort_order": "descending",
    "b_size": "10"
  },
  "facets": [
    {
      "@id": "3f1c",
      "title": "Topic",
      "field": "Subject",
      "type": "checkboxFacet",
      "multiple": true
    },
    {
      "@id": "9a2b",
      "title": "Published",
      "field": "effective",
      "type": "daterangeFacet",
      "visibility": "advanced"
    }
  ],
  "sortOnOptions": ["effective", "sortable_title"],
  "listingBodyTemplate": "summary"
}
```
