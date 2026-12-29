import { describe, expect, it } from 'vitest';

import en from '../../../../locales/en/common.json';
import it_ from '../../../../locales/it/common.json';

const sources = Object.values(
  import.meta.glob(
    ['./*.{ts,tsx}', '../../../ui/table-node.tsx', '!**/*.test.*'],
    {
      eager: true,
      import: 'default',
      query: '?raw',
    },
  ),
).join('\n') as string;

const flatten = (node: object, prefix = ''): Record<string, string> =>
  Object.assign(
    {},
    ...Object.entries(node).map(([key, value]) =>
      typeof value === 'string'
        ? { [prefix + key]: value }
        : flatten(value, `${prefix}${key}.`),
    ),
  );

const placeholders = (text: string) =>
  (text.match(/\{\{\w+\}\}/g) ?? []).sort();

describe('the table messages', () => {
  const english = flatten(en.plate.table);

  // `t(key, { defaultValue })`, and the list of width steps
  const used = [
    ...sources.matchAll(
      /'plate\.table\.([\w.]+)',\s*(?:\{\s*)?defaultValue:\s*'([^']*)'/g,
    ),
  ].map(([, key, text]) => [key, text] as const);

  it('have the English text of the code in the catalog', () => {
    expect(used.length).toBeGreaterThan(40);
    for (const [key, text] of used) expect(english[key], key).toBe(text);
  });

  it('are all used', () => {
    const keys = new Set<string>(used.map(([key]) => key));
    // Built from the kind of the calculation
    const unused = Object.keys(english).filter((key) => !keys.has(key));
    expect(unused.sort()).toEqual(
      ['average', 'count', 'max', 'min', 'sum'].map(
        (kind) => `calculations.${kind}`,
      ),
    );
  });

  it('have the same keys and placeholders in Italian', () => {
    const italian = flatten(it_.plate.table);
    expect(Object.keys(italian)).toEqual(Object.keys(english));
    for (const [key, text] of Object.entries(english)) {
      expect(placeholders(italian[key]), key).toEqual(placeholders(text));
    }
  });
});
