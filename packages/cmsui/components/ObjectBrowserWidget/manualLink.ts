import type { Brain } from '@plone/types';
import { flattenToAppURL, isInternalURL } from '@plone/helpers';

/**
 * A link typed or pasted into the object browser widget: the path of an
 * item of the site, or an external URL.
 */
export type ManualLink =
  { kind: 'internal'; path: string } | { kind: 'external'; url: string };

const SCHEME = /^[a-z][a-z\d+.-]*:/i;

// The path of a URL of the site, without its query, its fragment, a
// trailing slash or a view after the item (`/page/@@edit`, `/page/@history`).
function toSitePath(pathname: string): string {
  const path = pathname
    .split(/[?#]/)[0]
    .replace(/\/@{1,2}[^/]*$/, '')
    .replace(/\/+$/, '');
  return path || '/';
}

/**
 * Reads a typed link: a path (`/news/item`), a URL of the backend or of this
 * frontend (`origin`), or an external URL, with or without its scheme
 * (`plone.org` is `https://plone.org`). It returns `null` for text that is no
 * link.
 */
export function parseManualLink(
  input: string,
  origin?: string,
): ManualLink | null {
  const value = input.trim();
  if (!value) return null;

  if (value.startsWith('/')) {
    return value.startsWith('//')
      ? parseManualLink(`https:${value}`, origin)
      : { kind: 'internal', path: toSitePath(value) };
  }

  const candidate = SCHEME.test(value) ? value : `https://${value}`;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;

  if (isInternalURL(url.href)) {
    return { kind: 'internal', path: toSitePath(flattenToAppURL(url.href)) };
  }
  if (origin && url.origin === origin) {
    return { kind: 'internal', path: toSitePath(url.pathname) };
  }

  // A host name without a dot is a typo more often than an intranet host,
  // except for `localhost`.
  if (!url.hostname.includes('.') && url.hostname !== 'localhost') {
    return null;
  }
  return { kind: 'external', url: url.href };
}

/**
 * The text a link shows while it has no title: the URL without its scheme
 * and trailing slash.
 */
export function linkTitle(url: string): string {
  return url.replace(/^[a-z][a-z\d+.-]*:\/\//i, '').replace(/\/$/, '');
}

/**
 * Looks up the item at a path of the site with all its metadata, through the
 * object browser's resource route. It returns `undefined` when there's none.
 */
export async function fetchItemAtPath(
  path: string,
  signal?: AbortSignal,
): Promise<Brain | undefined> {
  const response = await fetch(
    `/@objectBrowserWidget${path}?path.depth=0&metadata_fields:list=_all`,
    {
      credentials: 'include',
      headers: { Accept: 'application/json' },
      signal,
    },
  );
  if (!response.ok) return undefined;
  const data = (await response.json()) as {
    results?: { items?: Brain[] };
  };
  return data.results?.items?.[0];
}

/**
 * Turns a typed link into the item the widget selects: the item of the site
 * at that path, with its metadata, or, for an external URL or a path with no
 * item, a link with the URL as its id and title.
 */
export async function resolveManualLink(
  link: ManualLink,
  signal?: AbortSignal,
): Promise<Partial<Brain> & { '@id': string; title: string }> {
  if (link.kind === 'external') {
    return { '@id': link.url, title: linkTitle(link.url) };
  }
  const item = await fetchItemAtPath(link.path, signal);
  return item
    ? { ...item, '@id': item['@id'], title: item.title }
    : { '@id': link.path, title: link.path };
}
