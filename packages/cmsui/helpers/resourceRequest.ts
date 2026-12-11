/**
 * Calls one of Aurora's resource routes from the browser, e.g. the ones the
 * control panels' drivers use. Resolves with the JSON body, and rejects with
 * the route's `message`, or the status, on an error status.
 */
export async function resourceRequest<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { Accept: 'application/json', ...init?.headers },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      body?.message || `${response.status} ${response.statusText}`,
    );
  }
  return body as T;
}

/** A request with a JSON body. */
export const jsonRequest = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});
