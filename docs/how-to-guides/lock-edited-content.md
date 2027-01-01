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

The lock alone can't prevent every overwrite: after an editor loses it, someone else can change the item, save it, and leave.
Items of types without locking have no lock at all.
So when a user saves, Plone Aurora compares the fields that the user changed with the saved item.
If someone else changed the same fields after the form opened, nothing is saved, and the form keeps its changes.
A dialog tells who saved the item last, links to the changes if the item has versions, and offers to save anyway.
Changes to other fields, publishing the item, or adding items to it don't open the dialog, because saving doesn't replace them.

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

The edit route only warns about newer changes if the form sends what its fields were when it opened.
Build the data with `withOriginal`, and handle the `changed` answer, which has the `name`, `date`, and `changesPath` of the last save if they are known.
To save anyway, send the changes without the original values.

```tsx
import { withOriginal } from '@plone/cmsui/helpers/saveConflict';

// `content` is the item that the form opened with.
fetcher.submit(withOriginal({ title: 'New title' }, content), {
  method: 'patch',
  encType: 'application/json',
});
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
