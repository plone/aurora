import { setup, teardown } from '../../utils/test';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import PloneClient from '../../client';
import { v4 as uuid } from 'uuid';
import type { RequestError } from '../types';

const cli = PloneClient.initialize({
  apiPath: 'http://localhost:55001/plone',
});

await cli.login({ data: { login: 'admin', password: 'secret' } });

beforeEach(async () => {
  await setup();
});

afterEach(async () => {
  await teardown();
});

describe('Get User', () => {
  test('Successful', async () => {
    const randomId = uuid();

    const userData = {
      username: `getTestUser${randomId}`,
      email: `getTestUser${randomId}@example.com`,
      password: 'password',
    };

    await cli.createUser({ data: userData });

    const result = await cli.getUser({ id: userData.username });

    expect(result.data.id).toBe(userData.username);
  });

  test('Successful - b_size', async () => {
    const username = `getTestUser${uuid()}`;
    await cli.createUser({
      data: {
        username,
        email: `${username}@example.com`,
        password: 'password',
      },
    });

    await cli.updateGroup({
      id: 'Reviewers',
      data: { users: { [username]: true } },
    });

    const result = await cli.getUser({ id: username, b_size: 1 });

    expect(result.data.groups.items).toHaveLength(1);
    expect(result.data.groups.items_total).toBeGreaterThan(1);
  });

  test('Failure', async () => {
    const userData = {
      username: 'getTestUserFail',
      email: 'getTestUser@exampleFail.com',
      password: 'password',
    };

    try {
      await cli.getUser({ id: userData.username });
    } catch (err) {
      expect((err as RequestError).status).toBe(404);
    }
  });
});
