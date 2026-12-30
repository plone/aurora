---
myst:
  html_meta:
    "description": "How Plone Aurora renews the session of a logged in user, and what happens to unsaved changes when it ends"
    "property=og:description": "How Plone Aurora renews the session of a logged in user, and what happens to unsaved changes when it ends"
    "property=og:title": "Keep users logged in"
    "keywords": "Plone Aurora, Plone, login, session, token, renewal, expiration, cookie"
---

# Keep users logged in

This guide explains how Plone Aurora renews the session of a logged in user, and how to use it in your own layouts and forms.

## How it works

Plone gives a token to a user who logs in.
By default, the token is valid for 12 hours.
Plone Aurora stores it in a signed, HTTP-only cookie that expires with the token, so scripts can't read it.

While a page is open, Plone Aurora renews the token when half of its time has passed.
The browser sends a request to the `@login-renew` route, which gets a new token from Plone and sets it in the cookie.
The answer only contains the seconds until the new token expires.

- All the tabs of a browser share the session, and one renewal counts for all.
- After the computer slept, or was offline, the page checks the session when the user comes back to it.
- If Plone isn't reachable, the page tries again after a minute.

A session still ends if no page was open for the lifetime of the token, or if the computer slept for longer than that.

## Change how long a session lasts

Plone sets the lifetime of the token.
In the Zope Management Interface of your site, open {menuselection}`acl_users --> jwt_auth`, and change {guilabel}`Token Validity Timeout` in the {guilabel}`Configuration` tab.
With `0`, the tokens never expire, and there's nothing to renew.

## When the session ends

The views of the CMS user interface stay open, and show a notice with a button to log in again in another tab.

A content form keeps its changes when the user saves them after the session ended.
After logging in again in another tab, the user saves the form once more.

## Renew the session in your own layout

The layouts of `@plone/publicui`, `@plone/cmsui`, and `@plone/contents` renew the session.
If an add-on replaces one of them, or adds another one, call `useSessionRenewal` in its component.

```tsx
import { Outlet } from 'react-router';
import { useSessionRenewal } from '@plone/layout/helpers/useSessionRenewal';

export default function Layout() {
  useSessionRenewal();

  return (
    <html>
      <body>
        <Outlet />
      </body>
    </html>
  );
}
```

The notice is a toast, so the layout also needs the `Toast` component of `@plone/layout`.

## Keep the changes of your own form

`requireAuthCookie` redirects to the login page, which discards what a form holds.
In the action of a form with content worth keeping, check the session with `hasOpenSession`, and return an answer that the form can show.

```tsx
import { data, type ActionFunctionArgs } from 'react-router';
import { hasOpenSession } from '@plone/react-router';

export async function action({ request }: ActionFunctionArgs) {
  if (!(await hasOpenSession(request))) {
    return data({ sessionEnded: true }, { status: 401 });
  }
  // Save the form
}
```
