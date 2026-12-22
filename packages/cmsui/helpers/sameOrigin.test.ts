import { describe, expect, it } from 'vitest';
import { isSameOrigin } from './sameOrigin';

const from = (headers: Record<string, string>) =>
  isSameOrigin(
    new Request('http://aurora:3000/@users-groups', {
      method: 'POST',
      headers,
    }),
  );

describe('isSameOrigin', () => {
  it.each([
    [true, { 'Sec-Fetch-Site': 'same-origin' }],
    [false, { 'Sec-Fetch-Site': 'same-site' }],
    [false, { 'Sec-Fetch-Site': 'cross-site' }],
    // What the browser says wins.
    [false, { 'Sec-Fetch-Site': 'cross-site', Origin: 'http://aurora:3000' }],
    [true, { Origin: 'http://aurora:3000' }],
    [false, { Origin: 'http://evil.example' }],
    [
      true,
      {
        Origin: 'https://plone.example',
        'X-Forwarded-Host': 'plone.example, proxy',
      },
    ],
    [false, { Origin: 'null' }],
    [false, {}],
  ])('is %s for %o', (expected, headers) => {
    expect(from(headers as Record<string, string>)).toBe(expected);
  });
});
