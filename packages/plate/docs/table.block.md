---
element: table
title: Table
document_model: plone.plate
---

A table. Its children are rows (`tr`), whose children are cells: `th` for header cells and `td` for the others. The children of a cell are block elements, usually paragraphs.

Every row has the same number of cells.

### Fields

- `colSizes`: optional widths of the columns, in pixels, for example `[200, 100]`. A table with a width from `blockWidth` scales them to it, so they work as proportions. Without them, the columns share the table's width.
- `blockWidth`: optional width of a table at the top level of the page: `default` (the text column), `medium` (1040 pixels), `layout` (the width of the page's layout), or `full` (the rest of the page). Defaults to `default`.
- `tableWidth`: optional custom width of the table, in pixels, which replaces `blockWidth`. Set `colSizes` too, so they add up to it.
- `tableAlign`: `center` centers the table on the page. Leave it out for a table that starts at the text column.

### Header and footer row

The first row is a header row when all its cells are `th`. In the published page, readers can then sort the table by its columns.

The last row is a footer row when it has `"footer": true`. Sorting and filtering leave it in place. A cell of the footer row can calculate its column, with the `calc` field: `sum`, `average`, `min`, `max`, or `count`. Write the result as the cell's text too. The editor updates it when the table changes.

### Numbers and the content language

Calculations and sorting read numbers in the notation of the content language. That is the language of the page, or the default language of the site for a page without one. It is never the language of the interface, so a result does not depend on who edits or reads the page.

- In German content, numbers have a decimal comma and points between thousands, such as `1.200,50 €`. There `1.200` is one thousand two hundred.
- In English content, numbers have a decimal point and commas between thousands, such as `1,200.50 €`. There `1,200` is one thousand two hundred.
- The notation follows the region of the language too, as the `Intl` data of the browser has it, and nothing more. For example, German of Switzerland (`de-CH`) has apostrophes between thousands and a decimal point, such as `1'200.50`, and German of Austria (`de-AT`) has a space between thousands, such as `1 200,50`. In both, `1.200` is not one thousand two hundred, as it is in `de`, but the plain number 1.2.
- A space between thousands, and a number with a decimal point only, such as `1200.50`, are read in every language.
- A number can have a unit after it: `€`, `$`, `%`, `EUR`, `CHF`, or `USD`, such as `1.200 €` or `5 %`. A currency can also stand in front of it, such as `$1,200`, `EUR 1.200`, or `-$1,200`, with or without a space.

Results are written in the same notation, with the decimals of the cell that has the most. A sum and an average have the unit of their cells when every cell writes the same one in the same place: after the number, as in `1.500 €`, or a currency in front of it, as in `$1,500`. A space, a no-break space and a narrow no-break space are the same there, and the result has the one of the first cell. Otherwise they have none. A negative result has its minus sign before the currency, as in `-$900`, or after it, as in `$-900`, when every negative cell writes it there. A result that rounds to zero has no minus sign. Sums and averages are counted on the decimal digits of the cells, so they are exact for numbers of any length. An average has one decimal more than its cells and is rounded half away from zero. A result also says how many cells of its column are not numbers, for example `15 (1 skipped)`. That note is stored with the result, so it is in the content language too.

The host passes the content language to `PlateEditor` and to `PlateRenderer`, as the `contentLanguage` prop, for example `de` or `pt-br`. Without a `contentLanguage`, the content language is English.

For the note, the editor calls the host's `t` with the `lng` option set to the content language, as i18next's `t` takes it. The host must have the texts of the content language loaded before it creates the editor. i18next answers in its fallback language for a language that it has not loaded, and a `t` that does not follow `lng` answers in the language of the interface. The note then depends on who edits the page. The blocks editor of `@plone/cmsui` loads the texts first, with `useLoadedLanguage` of `@plone/helpers`. The guide "Packages for Volto and Plone Aurora" of the Plone Aurora documentation describes it, with `getContentLanguage` and `useLoadLanguage`, in "The content language of the Plate editor".

When the host passes no content language, a column of German numbers cannot be read. The editor then keeps the result that is stored, as long as every cell of the column looks like a number. With a content language, a column whose cells cannot be read empties its result, like a column of text.

### Example

```json
{
  "type": "table",
  "children": [
    {
      "type": "tr",
      "children": [
        {
          "type": "th",
          "children": [{ "type": "p", "children": [{ "text": "Year" }] }]
        },
        {
          "type": "th",
          "children": [{ "type": "p", "children": [{ "text": "Visitors" }] }]
        }
      ]
    },
    {
      "type": "tr",
      "children": [
        {
          "type": "td",
          "children": [{ "type": "p", "children": [{ "text": "2025" }] }]
        },
        {
          "type": "td",
          "children": [{ "type": "p", "children": [{ "text": "12000" }] }]
        }
      ]
    },
    {
      "type": "tr",
      "footer": true,
      "children": [
        {
          "type": "td",
          "children": [{ "type": "p", "children": [{ "text": "Total" }] }]
        },
        {
          "type": "td",
          "calc": "sum",
          "children": [{ "type": "p", "children": [{ "text": "12000" }] }]
        }
      ]
    }
  ]
}
```
