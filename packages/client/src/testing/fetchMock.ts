import { vi } from 'vitest';

/**
 * Replaces `fetch` with a mock that answers every request with `body` as
 * JSON, or with no content when `body` is `undefined`. For tests of services
 * that the test backend doesn't have. Undo it with `vi.unstubAllGlobals()`.
 */
export function mockFetch(
  body?: unknown,
  status = body === undefined ? 204 : 200,
) {
  const fetchMock = vi.fn().mockImplementation(
    async () =>
      new Response(body === undefined ? null : JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** The method, the URL and the JSON body of a call to a `mockFetch` mock. */
export function sentRequest(
  fetchMock: ReturnType<typeof vi.fn>,
  call = 0,
): { method: string; url: URL; body: unknown } {
  const [url, init] = fetchMock.mock.calls[call] as [string, RequestInit];
  return {
    method: String(init.method),
    url: new URL(url),
    body: init.body ? JSON.parse(String(init.body)) : undefined,
  };
}
