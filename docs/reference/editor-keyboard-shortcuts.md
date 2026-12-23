---
myst:
  html_meta:
    "description": "The keyboard shortcuts of the Plone Aurora editor, and how an add-on shows its own"
    "property=og:description": "The keyboard shortcuts of the Plone Aurora editor, and how an add-on shows its own"
    "property=og:title": "Editor keyboard shortcuts"
    "keywords": "Plone Aurora, Plate, editor, keyboard shortcuts, accessibility, add-on"
---

# Editor keyboard shortcuts

Press {kbd}`Ctrl+/`, or {kbd}`⌘/` on Apple devices, in the editor to open the list of the shortcuts that work in it.
The keyboard button of the toolbar and the menu of a block open it too.

So does the button at the bottom of the sidebar, when you are in the title or in a text block, such as a paragraph or a heading, and when nothing is selected.

The tooltips of the toolbar, the slash menu, the {guilabel}`Turn into` menu, and the menu of a block show the shortcut next to each action that has one.

## Shortcuts

On Apple devices, use {kbd}`⌘` instead of {kbd}`Ctrl`, and {kbd}`⌥` instead of {kbd}`Alt`.

| Action | Keys |
| --- | --- |
| Bold, italic, underline | {kbd}`Ctrl+B`, {kbd}`Ctrl+I`, {kbd}`Ctrl+U` |
| Strikethrough | {kbd}`Ctrl+Shift+X` |
| Code | {kbd}`Ctrl+E` |
| Highlight | {kbd}`Ctrl+Shift+H` |
| Subscript, superscript | {kbd}`Ctrl+,`, {kbd}`Ctrl+.` |
| Link | {kbd}`Ctrl+K` |
| Text | {kbd}`Ctrl+Alt+0` |
| Heading 2 to 6 | {kbd}`Ctrl+Alt+2` to {kbd}`Ctrl+Alt+6` |
| Numbered list | {kbd}`Ctrl+Alt+7` |
| Bulleted list | {kbd}`Ctrl+Shift+8` |
| To-do list | {kbd}`Ctrl+Shift+9` |
| Code block | {kbd}`Ctrl+Alt+8` |
| Quote | {kbd}`Ctrl+Shift+.` |
| New block below, above | {kbd}`Ctrl+Enter`, {kbd}`Ctrl+Shift+Enter` |
| Select the block | {kbd}`Esc` |
| Duplicate the selected blocks | {kbd}`Ctrl+D` |

```{note}
In the keyboard layouts where {kbd}`/` is {kbd}`Shift+7`, such as the Spanish and the German ones, press {kbd}`Ctrl+Shift+7` to open the list of shortcuts.
These keys open it in every layout, so don't use them for a shortcut of your own.
```

## Show the shortcuts of an add-on

The editor reads the keys from the `shortcuts` of its Plate plugins, so the hints show what works, also when an add-on changes the keys of a core plugin.

Give the shortcut of your own plugin a `description` to add it to the list, in the group {guilabel}`More`.
The description is the text to show, or a translation key.

```ts
const AlertPlugin = createPlatePlugin({
  key: 'alert',
  shortcuts: {
    toggle: {
      keys: 'mod+alt+9',
      description: 'Alert',
      handler: ({ editor }) => editor.tf.toggleBlock('alert'),
    },
  },
});
```

`mod` is {kbd}`⌘` on Apple devices, and {kbd}`Ctrl` elsewhere.

An item of the slash menu shows the keys of the `toggle` shortcut of the plugin whose key is the item's `value`.
Set the item's `shortcut`, such as `shortcut: 'mod+alt+9'`, to show others.
