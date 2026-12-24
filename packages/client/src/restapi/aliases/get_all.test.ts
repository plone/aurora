import ploneClient from '../../client';
import { setup, teardown } from '../../utils/test';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

const cli = ploneClient.initialize({
  apiPath: 'http://localhost:55001/plone',
});

await cli.login({ data: { login: 'admin', password: 'secret' } });

beforeEach(async () => {
  await setup();
});

afterEach(async () => {
  await teardown();
});

async function addAliases() {
  await cli.createContent({
    path: '/',
    data: { '@type': 'Document', title: 'get-all-aliases-page' },
  });
  await cli.createAliases({
    data: {
      items: [
        { path: '/get-all-alias-1', 'redirect-to': '/get-all-aliases-page' },
        { path: '/get-all-alias-2', 'redirect-to': '/get-all-aliases-page' },
        { path: '/other-alias', 'redirect-to': '/get-all-aliases-page' },
      ],
    },
  });
}

describe('Get AliasesList', () => {
  test('Successful', async () => {
    const result = await cli.getAllAliases();

    expect(result.data['@id']).toBe('http://localhost:55001/plone/@aliases');
  });

  test('Filters by path', async () => {
    await addAliases();

    const result = await cli.getAllAliases({ query: '/get-all-alias' });

    expect(result.data.items.map((item) => item.path)).toEqual([
      '/get-all-alias-1',
      '/get-all-alias-2',
    ]);
  });

  test('Filters the manual ones', async () => {
    await addAliases();

    const manual = await cli.getAllAliases({ manual: true });
    const automatic = await cli.getAllAliases({ manual: false });

    expect(manual.data.items_total).toBe(3);
    expect(automatic.data.items.every((item) => !item.manual)).toBe(true);
  });

  test('Batches the results', async () => {
    await addAliases();

    const result = await cli.getAllAliases({ batchStart: 2, batchSize: 2 });

    expect(result.data.items_total).toBe(3);
    expect(result.data.items).toHaveLength(1);
  });
});
