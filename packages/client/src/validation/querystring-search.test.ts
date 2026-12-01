import { describe, expect, test } from 'vitest';
import { querystringSearchDataSchema } from './querystring-search';

const query = [
  {
    i: 'portal_type',
    o: 'plone.app.querystring.operation.selection.any',
    v: ['Document'],
  },
];

describe('querystringSearchDataSchema', () => {
  test('takes the batching options as numbers, as blocks store them', () => {
    const parsed = querystringSearchDataSchema.parse({
      query,
      limit: 2,
      b_size: 10,
      b_start: 0,
    });

    expect(parsed).toMatchObject({ limit: '2', b_size: '10', b_start: '0' });
  });

  test('takes the batching options as strings', () => {
    expect(querystringSearchDataSchema.parse({ query, limit: '2' }).limit).toBe(
      '2',
    );
  });

  test("converts Volto's boolean sort order", () => {
    expect(
      querystringSearchDataSchema.parse({ query, sort_order: true }).sort_order,
    ).toBe('descending');
    expect(
      querystringSearchDataSchema.parse({ query, sort_order: false })
        .sort_order,
    ).toBe('ascending');
    expect(
      querystringSearchDataSchema.parse({ query, sort_order: 'descending' })
        .sort_order,
    ).toBe('descending');
  });

  test('requires the query', () => {
    expect(() => querystringSearchDataSchema.parse({ limit: 2 })).toThrow();
  });
});
