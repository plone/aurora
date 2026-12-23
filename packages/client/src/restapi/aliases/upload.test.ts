// Node.js's `fetch` doesn't send the `FormData` of jsdom as multipart.
// @vitest-environment node
import ploneClient from '../../client';
import { setup, teardown } from '../../utils/test';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { RequestError } from '../types';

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

const csv = (content: string) => new Blob([content], { type: 'text/csv' });

describe('Upload Aliases', () => {
  test('Successful', async () => {
    await cli.createContent({
      path: '/',
      data: { '@type': 'Document', title: 'upload-aliases-page' },
    });

    const result = await cli.uploadAliases({
      file: csv('/upload-alias-1,/upload-aliases-page\n'),
    });
    expect(result.status).toBe(204);

    const aliases = await cli.getAllAliases({ query: '/upload-alias' });
    expect(aliases.data.items.map((item) => item.path)).toEqual([
      '/upload-alias-1',
    ]);
  });

  test('Failure', async () => {
    try {
      await cli.uploadAliases({ file: csv('/upload-alias-2\n') });
      expect.unreachable();
    } catch (err) {
      const error = err as RequestError & {
        data: { csv_errors: Array<{ line_number: number }> };
      };
      expect(error.status).toBe(400);
      expect(error.data.csv_errors[0].line_number).toBe(1);
    }
  });
});
