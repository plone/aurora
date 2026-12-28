---
myst:
  html_meta:
    "description": "How to bind a metadata field to a text-like Plate block in Plone Aurora."
    "property=og:description": "How to bind a metadata field to a text-like Plate block in Plone Aurora."
    "property=og:title": "Bind metadata fields to Plate text blocks"
    "keywords": "Plone Aurora, Plate, metadata, title block, how-to"
---

# Bind Metadata Fields To Plate Text Blocks

Use this guide when you want a Plate block to stay synchronized with a single metadata field such as `title` or `description`.

Reference:

- [Metadata Text Binding](../reference/metadata-text-binding.md)

Implementation sources:

- {file}`packages/plate/components/editor/plugins/metadata-text-binding.tsx`
- {file}`packages/plate/components/editor/plugins/title.tsx`

## Before You Start

This pattern fits when:

- one metadata field maps to one editor value
- the block can expose that value as a string

If your block is structured or maps multiple fields at once, stop here and use a richer abstraction instead.

## Steps

1. Extract the current value from the plugin node.
2. Call `useMetadataTextBinding` from an `afterEditable` component.
3. Implement `writeToEditor` inside the plugin so metadata changes can be applied safely.
4. Add unit and end-to-end tests for both sync directions.

## Example

```ts
function ExampleMetadataSync() {
  useMetadataTextBinding({
    field: 'description',
    getState: (editor) => {
      const entry = getMyNodeEntry(editor.children as unknown[]);

      return { value: entry && getNodeText(entry.node) };
    },
    writeToEditor: (editor, value) => {
      const entry = getMyNodeEntry(editor.children as unknown[]);
      if (!entry) return;

      const path = [entry.index];
      const hasCaret = isSelectionInside(editor.selection, path);
      editor.tf.replaceNodes(
        {
          ...(entry.node as object),
          children: [{ text: value }],
        } as any,
        { at: path },
      );
      // Replacing the block moves its caret into the block below.
      if (hasCaret) editor.tf.select(path, { edge: 'end' });
    },
  });

  return null;
}
```

## Practical Advice

- Keep `writeToEditor` plugin-local, because only the plugin knows the node shape it owns.
- If a replace is needed, put the cursor back in the block if it was there.
- Return `null` from `getState` when the block does not exist yet.
- Don't track the selection to decide which side wins: the hook decides by what changed.

## Testing

At minimum, cover:

- metadata to editor sync
- editor to metadata sync
- fast typing in the block
- undo and redo of a change that includes the block

Current examples:

- {file}`packages/plate/components/editor/plugins/metadata-text-binding.test.tsx`
- {file}`packages/cmsui/acceptance/tests/title-block-sync.test.ts`
