---
myst:
  html_meta:
    "description": "Configure a content type in Plone Aurora with one call to config.setContentType"
    "property=og:description": "Configure a content type in Plone Aurora with one call to config.setContentType"
    "property=og:title": "Configure a content type with one call"
    "keywords": "Plone Aurora, content type, setContentType, registry, view, icon, initial blocks, forms, downloadable, viewableInBrowser"
---

# Configure a content type with one call

This guide shows how to set how a content type looks and behaves in Plone Aurora with `config.setContentType`.
Use it in the add-on that ships the content type, in the same configuration file as the rest of its registry entries.

Without it, the configuration of one content type spreads over several keys of the registry: its view, its icon, its initial blocks, its links, and its forms, each with its own shape.
`config.setContentType` writes all of them in one call.

## Set the fields of a content type

The following example configures a `Video` content type that an add-on ships:

```ts
import type { ConfigType } from '@plone/registry';
import VideoView from './views/VideoView';
import VideoIcon from './icons/VideoIcon';
import VideoAddForm from './forms/VideoAddForm';

export default function install(config: ConfigType) {
  config.setContentType({
    type: 'Video',
    view: VideoView,
    icon: VideoIcon,
    initialBlocks: [
      { type: 'title', children: [{ text: '' }] },
      { type: 'p', children: [{ text: '' }] },
    ],
    initialBlocksFocus: 'title',
    viewableInBrowser: true,
    mostUsed: true,
    addForm: VideoAddForm,
  });

  return config;
}
```

Each field writes the registry key that holds that part of the content type.
The keys stay the source of truth, so code that reads or writes them directly keeps working.
The reference below lists the key of each field.

## Change one field later

A field that you do not give keeps its current value.
So another add-on can adjust a content type that the add-on above configured, and change only what it names:

```ts
config.setContentType({ type: 'Video', hideBreadcrumbs: true });
```

The `Video` type keeps its view, its icon and its other fields.

## Choose how the links to the files work

Anonymous visitors follow the links of the items of a type to the item.
For a type that holds a file, you can make the link download the file, or open it in the browser:

```ts
// Download the file, as Plone Aurora does for File by default
config.setContentType({ type: 'Video', downloadable: true });

// Or open the file in the browser, for example a PDF
config.setContentType({ type: 'Video', viewableInBrowser: true });
```

A type can be in only one of the two lists.
Setting one to `true` removes the type from the other list.
Setting both to `true` in the same call is an error.

## Replace the forms of a content type

`addForm`, `editForm` and `translateForm` take the component of the form.
Each one registers the form for the type, the same way `config.registerComponent` does with the type as its dependency:

```ts
config.setContentType({
  type: 'Video',
  addForm: VideoAddForm,
  editForm: VideoEditForm,
  translateForm: VideoTranslateForm,
});
```

## Write the initial blocks as a Plate document

`initialBlocks` takes a Plate document, the nodes of the `main` region of the item.
Volto shares this method, and takes a list of block types or of block data there.
Plone Aurora does not read a list in Volto's shape.
If the type already has a Plate document, a list in Volto's shape does not replace it, and the call logs a warning that names the type.

To set where the editor places the cursor when a new item of the type starts, give `initialBlocksFocus`.
It is the type of a node, such as `title`, or the `@type` of a Plone block, such as `teaser`.
The editor uses the first node that matches, in the document.

To learn more about the blocks of a new item, read {doc}`/how-to-guides/set-initial-blocks`.

## Next steps

The reference of every field is in {doc}`/configuration/configuration-registry`.
To set only the icon of a content type, read {doc}`/how-to-guides/icons`.
