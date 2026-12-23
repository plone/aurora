---
myst:
  html_meta:
    "description": "How to access and modify the configuration registry"
    "property=og:description": "How to access and modify the configuration registry"
    "property=og:title": "Customize Plone Aurora using the configuration registry"
    "keywords": "Plone Aurora, @plone/registry, registry, configuration"
---

# Customize Plone Aurora using the configuration registry

The registry is the central place for configuring your Plone Aurora application.
Configuration is typically located in the {file}`index.ts` file at the add-on's root level and inside the {file}`config` directory, if it exists.
The following configuration file example shows how to modify existing entries or add new ones.

```ts
import type { ConfigType } from '@plone/registry';
import MyBlockInfo from 'my/addon/blocks/MyBlockInfo';

export default function install(config: ConfigType) {
  // Register a new block
  config.blocks.blocksConfig.myBlock = MyBlockInfo;

  // Add a content type to the "most used" section
  // of the content type menu in the toolbar
  config.settings.mostUsedTypes = [
    // Keep existing entries and append the new one
    // to avoid overwriting them (unless intentional)
    ...config.settings.mostUsedTypes,
    'My Content Type',
  ];

  // Rest of the configuration goes here

  return config;
}
```

You can then use the configuration in your code using the `config` exported from `@plone/registry`.

```ts
import config from '@plone/registry';

const mostUsedTypes = config.settings.mostUsedTypes;
// Value: ["Document", "Folder", "File", "My Content Type"]
```

## Set a content type with `config.setContentType`

`config.setContentType` sets how a content type looks and behaves in one call.
Each field writes the registry key that holds that part, and a field that you do not give leaves its key alone.
{doc}`/how-to-guides/configure-a-content-type` shows how to use it.

```ts
config.setContentType({
  type: 'Video',
  view: VideoView,
  icon: VideoIcon,
  initialBlocks: [{ type: 'title', children: [{ text: '' }] }],
  initialBlocksFocus: 'title',
  downloadable: false,
  viewableInBrowser: true,
  addForm: VideoAddForm,
  editForm: VideoEditForm,
  translateForm: VideoTranslateForm,
  hideBreadcrumbs: false,
  mostUsed: true,
});
```

The options have the type `ContentTypeOptions` from `@plone/types`.

| Field | Key it writes | Behavior |
| --- | --- | --- |
| `type` | (the content type) | Required. The `@type` of the content type. |
| `view` | `config.views.contentTypesViews` | The view of the content. |
| `icon` | `config.settings.contentIcons` | The icon of the content type. |
| `initialBlocks` | `config.blocks.initialBlocks` | A Plate document, the blocks a new item starts with. A list in Volto's shape is not written, and a warning names the type. |
| `initialBlocksFocus` | `config.blocks.initialBlocksFocus` | The node type, or the `@type` of a Plone block, where the editor of a new item places the cursor. |
| `downloadable` | `config.settings.downloadableObjects` | Links of the type download the file, for anonymous users. `true` removes the type from `viewableInBrowserObjects`. |
| `viewableInBrowser` | `config.settings.viewableInBrowserObjects` | Links of the type open the file in the browser, for anonymous users. `true` removes the type from `downloadableObjects`. |
| `addForm` | `AddForm` component, with the type as dependency | The form that adds an item of the type. |
| `editForm` | `EditForm` component, with the type as dependency | The form that edits an item of the type. |
| `translateForm` | `TranslateForm` component, with the type as dependency | The form that translates an item of the type. |
| `hideBreadcrumbs` | `config.settings.hideBreadcrumbs` | `true` adds the type to the list, `false` removes it. |
| `mostUsed` | `config.settings.mostUsedTypes` | `true` adds the type to the "most used" group of the "Add" menu, `false` removes it. |

The list fields add the type once, and never twice.
Setting both `downloadable` and `viewableInBrowser` to `true` in one call throws an error.

