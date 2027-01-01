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
Plone Aurora stores it in `aurora_auth`, a signed, HTTP-only cookie that expires with the token, so scripts can't read it.

While a page is open, Plone Aurora renews the token when half of its time has passed.
The browser sends a request to the `@login-renew` route, which gets a new token from Plone and sets it in the cookie.
The answer only tells when the new token expires.

- All the tabs of a browser share the session, and one renewal counts for all.
- After the computer slept, or was offline, the page checks the session when the user comes back to it.
- If Plone isn't reachable, the page tries again after a minute.

A session still ends if no page was open for the lifetime of the token, or if the computer slept for longer than that.

### Responses that arrive late

Several tabs share the cookies, and a response to an older request can arrive after a newer one.

Plone Aurora therefore keeps a second signed, HTTP-only cookie, `aurora_auth_session`.
It has the identifier of the open session, which the cookie with the token also has.
Only logging in and logging out change it.
If the token of a renewal arrives after the user logged out, its session is no longer open, and the user stays logged out.

### Tokens that Plone refuses

Plone can refuse a token before it expires, for example after the secret of the site changed.
Plone Aurora then treats the user as an anonymous visitor: the login page opens, and the views that need a login lead to it.
It doesn't remove the cookie with the token, because another tab may have renewed it in the meantime.
The next login replaces it.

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
`ploneAuthRefusedContext` tells whether Plone refused the token of the request.

```tsx
import { data, type ActionFunctionArgs } from 'react-router';
import { hasOpenSession } from '@plone/react-router';
import { ploneAuthRefusedContext } from '@plone/react-router/context';

export async function action({ request, context }: ActionFunctionArgs) {
  if (
    !(await hasOpenSession(request)) ||
    context.get(ploneAuthRefusedContext)
  ) {
    return data({ sessionEnded: true }, { status: 401 });
  }
  // Save the form
}
```

## Require a login in your own view

Call `requireAuthCookie` of `@plone/react-router` in the loader.
It sends visitors who aren't logged in to the login page.
Pass it the `context` too, so that it does the same for a user whose token Plone refused.

```ts
import type { LoaderFunctionArgs } from 'react-router';
import { requireAuthCookie } from '@plone/react-router';

export async function loader({ request, context }: LoaderFunctionArgs) {
  await requireAuthCookie(request, context);
  // Load the data of the view
}
```

## Log users in and out in your own add-on

If an add-on logs users in by other means, such as single sign-on, or sets the cookies itself, use the functions of `@plone/react-router`.
They keep the two cookies in step.

`setAuthOnResponse(response, token, options)`
:   Logs a user in with a token of Plone.

`renewAuthOnResponse(request, response, token, options)`
:   Gives the session of the request a new token.

`clearAuthOnResponse(response)`, or `redirectWithClearedCookie(url)`
:   Logs the user out.

Pass the expiration of the token with `{ expires: getTokenExpiration(token) }`.

To get the token of a request, use `getAuthFromRequest`.
Don't read the `aurora_auth` cookie yourself: besides the token, it has the identifier of the session, and its token may no longer count.
Don't set it yourself either: without the cookie of the session, its token doesn't count.
