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

describe('Get GroupsList', () => {
  test('Successful', async () => {
    const result = await cli.getGroups();
    expect(result.data[0]).toHaveProperty('id');
  });

  test('Successful - query and limit', async () => {
    const all = await cli.getGroups({ query: 'Admin' });
    expect(all.data.map(({ id }) => id)).toEqual(
      expect.arrayContaining(['Administrators', 'Site Administrators']),
    );
    expect(all.data.map(({ id }) => id)).not.toContain('Reviewers');

    // Plone returns one more than the limit.
    const some = await cli.getGroups({ query: 'a' });
    const limited = await cli.getGroups({ query: 'a', limit: 1 });
    expect(some.data.length).toBeGreaterThan(2);
    expect(limited.data.length).toBeLessThanOrEqual(2);
  });
});
