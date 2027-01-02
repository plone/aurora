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

describe('Get QueryString', () => {
  test('Successful', async () => {
    const result = await cli.getQuerystring();

    expect(result.data['@id']).toBe(
      'http://localhost:55001/plone/@querystring',
    );
  });

  test('Of a content item', async () => {
    await cli.createContent({
      path: '/',
      data: { '@type': 'Document', id: 'my-page', title: 'My page' },
    });

    const result = await cli.getQuerystring({
      path: '/my-page',
      language: 'en',
    });

    expect(result.data['@id']).toBe(
      'http://localhost:55001/plone/my-page/@querystring',
    );
  });
});
