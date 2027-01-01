import { setup, teardown } from '../../utils/test';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

import PloneClient from '../../client';

const apiPath = 'http://localhost:55001/plone';

beforeEach(async () => {
  await setup();
});

afterEach(async () => {
  await teardown();
});

describe('Login renew', () => {
  // Before any login: the tests keep the backend's cookie (`setupTesting.ts`),
  // which would authenticate this request too.
  test('fails without a token', async () => {
    const cli = PloneClient.initialize({ apiPath });
    await expect(cli.loginRenew()).rejects.toMatchObject({ status: 401 });
  });

  test('returns a new token that the backend accepts', async () => {
    const { data: login } = await PloneClient.initialize({ apiPath }).login({
      data: { login: 'admin', password: 'secret' },
    });

    const cli = PloneClient.initialize({ apiPath, token: login.token });
    const { data } = await cli.loginRenew();
    expect(data.token).toBeTypeOf('string');

    const renewed = PloneClient.initialize({ apiPath, token: data.token });
    const { data: user } = await renewed.getUser({ id: 'admin' });
    expect(user.id).toBe('admin');
  });
});
