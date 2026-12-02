import '@testing-library/jest-dom';

// The integration tests log in once and rely on the `__ac` cookie of the
// backend, like a browser does. Node.js's `fetch` has no cookie jar, so keep
// one here for the origin of the test backend.
const BACKEND_ORIGIN = 'http://localhost:55001';
const jar = new Map<string, string>();
const nodeFetch = globalThis.fetch;

function storeCookies(response: Response) {
  for (const header of response.headers.getSetCookie()) {
    const [pair, ...attributes] = header.split(';');
    const separator = pair.indexOf('=');
    const name = pair.slice(0, separator).trim();
    const value = pair.slice(separator + 1).trim();
    const expired = attributes.some((attribute) => {
      const [key, attributeValue = ''] = attribute.trim().split('=');
      if (key.toLowerCase() === 'max-age') return Number(attributeValue) <= 0;
      if (key.toLowerCase() === 'expires') {
        return new Date(attributeValue).getTime() <= Date.now();
      }
      return false;
    });
    if (!value || expired) jar.delete(name);
    else jar.set(name, value);
  }
}

globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.origin !== BACKEND_ORIGIN) return nodeFetch(input, init);

  const headers = new Headers(init?.headers);
  if (jar.size && !headers.has('Cookie')) {
    headers.set(
      'Cookie',
      [...jar].map(([name, value]) => `${name}=${value}`).join('; '),
    );
  }
  const response = await nodeFetch(input, { ...init, headers });
  storeCookies(response);
  return response;
};
