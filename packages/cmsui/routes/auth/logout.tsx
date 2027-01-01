import { redirectWithClearedCookie } from '@plone/react-router';

export async function loader() {
  // Plone's `@logout` isn't called: `@plone/client` doesn't have it, and the
  // backend doesn't need it by default.
  // See https://6.docs.plone.org/plone.restapi/docs/source/usage/authentication.html
  return redirectWithClearedCookie();
}
