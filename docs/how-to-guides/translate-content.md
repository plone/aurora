---
myst:
  html_meta:
    "description": "How to create a translation of a content item in Plone Aurora while reading the original side by side"
    "property=og:description": "How to create a translation of a content item in Plone Aurora while reading the original side by side"
    "property=og:title": "Translate content"
    "keywords": "Plone Aurora, translate, translation, multilingual, babel"
---

# Translate content

This guide shows you how to create a translation of a content item while reading the original side by side.

## Requirements

Your site must be multilingual.
Install the `plone.app.multilingual` add-on, and configure at least two site languages in the {guilabel}`Language` control panel.
The backend then provides one root folder per language, and Aurora places every translation in the folder of its language.

## Open the translation view

1. Open the item to translate.
2. In the toolbar, open the {guilabel}`More` menu, and select {guilabel}`Manage translations`.
3. In the row of the target language, select the language icon, labeled {guilabel}`Create the <language> translation`.

Refer to {doc}`/how-to-guides/manage-translations` for what else you can do there.

You can also open the translation view directly by URL.
Append the path of the item to translate to `@@translate`, and pass the target language as a query parameter.

```text
https://example.com/@@translate/<path-to-item>?language=<language-code>
```

For example, to translate the English page at `/en/welcome` to German, open the following URL.

```text
https://example.com/@@translate/en/welcome?language=de
```

If a translation in the target language already exists, the view redirects to the edit view of that translation.

## Translate the content

The view shows the original in the {guilabel}`Source` panel on the left, and the new translation on the right.
The panel stays in sight while you scroll the translation.
On a narrow screen, the panel is above the translation and starts closed.
Select {guilabel}`Show` to open it.

Links in the original open in a new tab, so you don't lose your translation.

The {guilabel}`Blocks` and {guilabel}`Metadata` tabs switch both columns at the same time.

In the {guilabel}`Blocks` tab, the left column shows the original as the site renders it, and the right column shows the block editor for the translation.
The translation starts with the same block structure as the original.

-   Text, and blocks that contain text, such as tables, accordions, and grids, contain the original text.
    Overwrite it with your translation.
-   Other blocks, such as a teaser, appear empty at their original position.
    Fill them as you would fill a manually added block.

The block settings sidebar starts closed, to leave room for both columns.
Select the {guilabel}`Settings` button in the toolbar to open it.

In the {guilabel}`Metadata` tab, the right column shows the fields of the translation, and the left column shows the original's values for the same group of fields.
The fields start empty and show the text of the original as placeholders.
Enter the translated values, starting with the {guilabel}`Title`.

## Save the translation

Select the {guilabel}`Save` button in the toolbar.
Aurora creates the translation in the root folder of the target language, links it to the original, and opens the edit view of the new translation.

Fields that you leave empty stay empty on the translation.
The link between the original and the translation lets visitors switch between the two language versions of the item.
