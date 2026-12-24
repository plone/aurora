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

describe('Update Group', () => {
  test('Successful', async () => {
    const randomId = uuid();
    const groupData = {
      groupname: `updategroup${randomId}`,
      description: 'new description',
    };

    await cli.createGroup({ data: groupData });

    const updateGroupData = {
      description: 'changed description',
    };
    await cli.updateGroup({
      id: groupData.groupname,
      data: updateGroupData,
    });

    const group = await cli.getGroup({
      id: groupData.groupname,
    });

    expect(group.data.description).toBe('changed description');
  });

  test('Successful - roles and users', async () => {
    const groupname = `updategroup${uuid()}`;
    const username = `updategroupuser${uuid()}`;
    await cli.createUser({
      data: {
        username,
        email: `${username}@example.com`,
        password: 'password',
      },
    });
    await cli.createGroup({ data: { groupname } });

    await cli.updateGroup({
      id: groupname,
      data: { roles: ['Editor'], users: { [username]: true } },
    });
    let group = await cli.getGroup({ id: groupname });
    expect(group.data.roles).toContain('Editor');
    expect(group.data.members.items).toContain(username);

    await cli.updateGroup({
      id: groupname,
      data: { users: { [username]: false } },
    });
    group = await cli.getGroup({ id: groupname });
    expect(group.data.members.items).not.toContain(username);
  });

  test('Failure', async () => {
    const groupId = 'blah';
    const updateGroupData = {
      description: 'asd',
    };

    try {
      await cli.updateGroup({ id: groupId, data: updateGroupData });
    } catch (err) {
      expect((err as RequestError).status).toBe(400);
    }
  });
});
