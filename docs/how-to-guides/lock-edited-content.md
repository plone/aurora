---
myst:
  html_meta:
    "description": "How Plone Aurora locks an item while someone edits it, and how to use the lock in your own forms and requests"
    "property=og:description": "How Plone Aurora locks an item while someone edits it, and how to use the lock in your own forms and requests"
    "property=og:title": "Lock content while it is edited"
    "keywords": "Plone Aurora, Plone, lock, locking, edit, unlock, Lock-Token, conflict"
---

# Lock content while it is edited

This guide explains how Plone Aurora keeps two people from editing the same item at the same time, and how to use the lock in your own forms and requests.

## How it works

The edit view locks the item when it opens, and releases the lock when the user saves, cancels, goes to another page, or closes the tab.
Plone ends a lock after 10 minutes, so the view renews it every 5 minutes, and when the user comes back to the page.
If a browser crashes, the item is free again after at most 10 minutes.

While an item is locked, others who open its edit view see who is editing it, and when their editor was last active.
If Plone allows it, they can unlock the item and edit it themselves.

An editor who loses the lock keeps the form with its changes, and gets a notice with the same option to unlock the item.
Plone refuses to save the form until then.

If the session of the user ends, nobody renews the lock, so others can edit the item after at most 10 minutes.
After logging in again in another tab, the view locks the item again when the user comes back to it, or tells who has taken the lock.

## Which content is locked

Plone locks the content types that have the {guilabel}`Locking` behavior.
To turn locking off for the whole site, clear {guilabel}`Enable locking for through-the-web edits` in the {guilabel}`Editing` control panel.

## What a lock prevents

While an item is locked, Plone refuses the following changes from anyone else:

- changes to its fields, which include its layout, tags, and properties
- a new order of the items in it
- moving, renaming, or deleting it

Other changes, such as workflow transitions, sharing, and adding items to it, are still possible.

## Use the lock in your own forms

A form that you register for a content type, as in {doc}`replace-the-forms-of-a-content-type`, runs inside the lock of the edit view.
If it saves with its own fetcher, handle the `locked` answer of the edit route, and call the function that `useReportLock` returns to show who has the lock.

```tsx
import { useEffect } from 'react';
import { useFetcher } from 'react-router';
import { useReportLock } from '@plone/cmsui/components/ContentLock/ContentLock';

export default function EventForm() {
  const fetcher = useFetcher<{ locked?: boolean }>();
  const reportLock = useReportLock();

  useEffect(() => {
    if (fetcher.data?.locked) reportLock();
  }, [fetcher.data, reportLock]);

  // Render the form
}
```

## Change a locked item from your own routes

Plone also refuses the changes of the user who has the lock, unless the request has the token of the lock.
`getOwnLockToken` returns it, only if the lock belongs to the user.

```ts
import { getOwnLockToken } from '@plone/layout/helpers';

const { data: content } = await cli.getContent({ path });

await cli.updateContent({
  path,
  data: { title: 'New title' },
  locktoken: getOwnLockToken(content.lock, userId),
});
```

When someone else has the lock, the request fails.
`isLockedError`, from the same module, tells such an error from others.
