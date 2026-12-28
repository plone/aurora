---
myst:
  html_meta:
    "description": "Reference for metadata-backed text bindings in Plate plugins."
    "property=og:description": "Reference for metadata-backed text bindings in Plate plugins."
    "property=og:title": "Metadata text binding reference for Plone Aurora"
    "keywords": "Plone Aurora, Plate, metadata, title block, editor binding"
---

# Metadata Text Binding

`useMetadataTextBinding` is a small synchronization helper for Plate plugins that mirror a metadata field into a text-like block in the editor.

Current implementation:

- Source: {file}`packages/plate/components/editor/plugins/metadata-text-binding.tsx`
- Example usage: {file}`packages/plate/components/editor/plugins/title.tsx`

How to apply it in a plugin:

- See [Bind Metadata Fields To Plate Text Blocks](../how-to-guides/bind-metadata-fields-to-plate-text-blocks.md)

## What It Is For

Use it when all of the following are true:

- One metadata field maps to one editor value.
- The editor value is plain text or can be treated as plain text.
- Metadata-to-editor writes can be implemented by a plugin-specific `writeToEditor` function.

Typical fits:

- Title block bound to `title`
- Subtitle block bound to `description`
- Simple summary or teaser text block bound to a single field

## What It Guarantees

The helper decides by what changed since the last sync, not by where the cursor is:

- When the editor opens, the metadata field wins and is written into the block. This isn't added to the undo history.
- When the metadata field changed, it wins and is written into the block.
- When only the block changed, such as by typing or undo, the block wins and is written into the metadata field.
- When the block appears in an open editor, such as by a line that becomes the block or by undo, the block wins, even if the metadata field changed while the block was absent.

Both values are read when the sync runs, so a value from an earlier render is never written.

## API

```ts
useMetadataTextBinding({
  field: 'title',
  getState: (editor) => ({ value: 'Current text' }),
  writeToEditor: (editor, value) => {
    // plugin-specific editor update
  },
});
```

Binding shape:

- `field`: the metadata field's name in the form the editor is rendered in (`useOptionalFormContext` from `@plone/helpers`); outside a form, the binding does nothing
- `getState(editor)`: returns:
  - `value`: current plain-text value represented by the block, or `null` if the block is absent
- `writeToEditor(editor, value)`: applies an external metadata update into the block

## When Not To Use It

This helper is intentionally narrow. Do not use it for:

- Structured metadata that maps to multiple nodes or multiple fields
- Rich text metadata where plain-text extraction is lossy
- Blocks whose editor state cannot be represented as a single string
- Cases where changes of the metadata field and of the block must be merged, instead of one replacing the other

For those cases, create a richer binding abstraction with explicit serialization and conflict handling.

## Notes

- Prefer minimal metadata-to-editor writes, but correctness matters more than micro-optimizing transforms.
- If a structural replace is required, put the cursor back in the block if it was there: Slate moves it to the next block.
- Return `null` from `getState` when the block is absent so the helper stays idle.
- Add both unit coverage for sync decisions and end-to-end coverage for the real editor behavior.
