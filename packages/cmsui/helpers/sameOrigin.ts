/**
 * Whether a request that changes something comes from this site's own pages.
 * Browsers say so in `Sec-Fetch-Site`, which a page can't forge. Older ones
 * only send `Origin`, compared with the host the visitor asked for: behind a
 * proxy that is `X-Forwarded-Host`. A request with neither isn't from a page
 * of this site.
 */
export function isSameOrigin(request: Request): boolean {
  const site = request.headers.get('Sec-Fetch-Site');
  if (site) return site === 'same-origin';
  const origin = request.headers.get('Origin');
  if (!origin || !URL.canParse(origin)) return false;
  const host =
    request.headers.get('X-Forwarded-Host')?.split(',')[0].trim() ||
    request.headers.get('Host') ||
    new URL(request.url).host;
  return new URL(origin).host === host;
}
