---
myst:
  html_meta:
    "description": "How to hide, replace, or style the related items shown below the content in Plone Aurora"
    "property=og:description": "How to hide, replace, or style the related items shown below the content in Plone Aurora"
    "property=og:title": "Customize the related items"
    "keywords": "Plone Aurora, related items, slot, belowContent, theme"
---

# Customize the related items

Plone Aurora lists the related items of a content item as links below its content.
The list is the slot component `RelatedItems`, which `@plone/layout` registers in the `belowContent` slot.
It renders nothing when the content item has no related items.

Anonymous visitors don't see related items that are in the `private` state.

This guide shows you how to hide, replace, or style the list.
To learn how slots work in general, refer to {doc}`register-slots`.

## Hide the related items

Unregister the slot component in your add-on's configuration.

```ts
import type { ConfigType } from '@plone/registry';

export default function install(config: ConfigType) {
  config.unRegisterSlotComponent('belowContent', 'RelatedItems', 0);

  return config;
}
```

## Replace the related items

Register your own component in the `belowContent` slot under the same name.

```ts
import type { ConfigType } from '@plone/registry';
import MyRelatedItems from './MyRelatedItems';

export default function install(config: ConfigType) {
  config.registerSlotComponent({
    name: 'RelatedItems',
    slot: 'belowContent',
    component: MyRelatedItems,
  });

  return config;
}
```

Your component receives the slot props, including `content`, from which you can read `content.relatedItems`.

To replace the list for some content only, add `predicates` to the registration.
The default list still shows for the rest.

## Style the related items

Use these class names in your theme's {file}`styles/publicui.css`.

`related-items`
: The `nav` element around the heading and the list.

`related-items-title`
: The heading.

`related-items-list`
: The list of links.
