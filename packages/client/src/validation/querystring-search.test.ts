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

  describe('depth', () => {
    const path = {
      i: 'path',
      o: 'plone.app.querystring.operation.string.absolutePath',
      v: '/news',
    };

    test('adds the depth to the path criteria, as Plone takes it', () => {
      const parsed = querystringSearchDataSchema.parse({
        query: [...query, path],
        depth: 1,
      });

      expect(parsed.query).toEqual([...query, { ...path, v: '/news::1' }]);
      expect(parsed).not.toHaveProperty('depth');
    });

    test('takes a depth of 0, for the path itself', () => {
      expect(
        querystringSearchDataSchema.parse({ query: [path], depth: 0 }).query[0]
          .v,
      ).toBe('/news::0');
    });

    test('leaves the path criteria alone without a depth', () => {
      for (const depth of [undefined, null, '']) {
        expect(
          querystringSearchDataSchema.parse({ query: [path], depth }).query[0]
            .v,
        ).toBe('/news');
      }
    });

    test('keeps a depth that is already in the path, and empty paths', () => {
      const parsed = querystringSearchDataSchema.parse({
        query: [
          { ...path, v: '/news::2' },
          { ...path, v: '' },
        ],
        depth: 1,
      });

      expect(parsed.query.map((criterion) => criterion.v)).toEqual([
        '/news::2',
        '',
      ]);
    });
  });
});
