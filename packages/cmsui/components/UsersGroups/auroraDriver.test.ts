import { afterEach, describe, expect, it, vi } from 'vitest';
import { NO_USERS_GROUPS_CAPABILITIES } from '@plone/controlpanels';
import { createUsersGroupsAuroraDriver } from './auroraDriver';

const answer = (body: unknown, init?: ResponseInit) =>
  vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => new Response(JSON.stringify(body), init));

afterEach(() => vi.restoreAllMocks());

describe('the users and groups Aurora driver', () => {
  const driver = createUsersGroupsAuroraDriver();

  it('searches with every filter in the query string', async () => {
    const fetchMock = answer({ items: [] });
    await driver.searchUsers({
      search: 'ann & co',
      groups: ['Editors', 'Reviewers'],
      limit: 26,
    });
    const url = new URL(String(fetchMock.mock.calls[0][0]), 'http://aurora');
    expect(url.pathname).toBe('/@users-groups/users');
    expect(url.searchParams.get('search')).toBe('ann & co');
    expect(url.searchParams.getAll('group')).toEqual(['Editors', 'Reviewers']);
    expect(url.searchParams.get('limit')).toBe('26');
  });

  it('encodes ids', async () => {
    const fetchMock = answer({});
    await driver.getUser('a/b?c@example.com');
    await driver.getGroup('Über uns', { membersLimit: 50 });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/@users-groups/users/a%2Fb%3Fc%40example.com',
      '/@users-groups/groups/%C3%9Cber%20uns?members=50',
    ]);
  });

  it('sends changes as JSON, with ids in the body', async () => {
    const fetchMock = answer({ succeeded: ['ann'], failed: [], skipped: [] });
    await driver.updateUser('ann', { roles: { Editor: true } });
    await driver.deleteUsers(['ann'], { deleteLocalRoles: true });
    expect(
      fetchMock.mock.calls.map(([url, init]) => [
        url,
        init?.method,
        (init?.headers as Record<string, string>)['Content-Type'],
        JSON.parse(String(init?.body)),
      ]),
    ).toEqual([
      [
        '/@users-groups/@update-user',
        'POST',
        'application/json',
        { id: 'ann', changes: { roles: { Editor: true } } },
      ],
      [
        '/@users-groups/@delete-users',
        'POST',
        'application/json',
        { ids: ['ann'], options: { deleteLocalRoles: true } },
      ],
    ]);
  });

  it('sends and gets CSV files as JSON, when the backend has them', async () => {
    expect(driver.exportUsersCsv).toBeUndefined();
    expect(driver.importUsersCsv).toBeUndefined();
    const withCsv = createUsersGroupsAuroraDriver({
      ...NO_USERS_GROUPS_CAPABILITIES,
      csvExport: true,
      csvImport: true,
    });
    const fetchMock = answer({ csv: 'id\nann\n' });
    const file = await withCsv.exportUsersCsv?.();
    expect(file?.type).toMatch(/^text\/csv/);
    expect(file?.size).toBe(7);
    await withCsv.importUsersCsv?.({ text: async () => 'a,b' } as Blob);
    expect(fetchMock.mock.calls[1]).toMatchObject([
      '/@users-groups/@import-users',
      { method: 'POST', body: '{"csv":"a,b"}' },
    ]);
  });

  it('fails with the message and the status of the answer', async () => {
    answer({ message: 'Not allowed' }, { status: 403 });
    await expect(driver.listRoles()).rejects.toMatchObject({
      message: 'Not allowed',
      status: 403,
    });
  });

  it('fails with the status when the answer has no message', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('<html>', { status: 502, statusText: 'Bad Gateway' }),
    );
    await expect(driver.listRoles()).rejects.toMatchObject({
      message: '502 Bad Gateway',
      status: 502,
    });
  });

  it('has the password methods only when the backend can reset them', () => {
    expect(driver.resetPassword).toBeUndefined();
    expect(
      createUsersGroupsAuroraDriver({
        ...NO_USERS_GROUPS_CAPABILITIES,
        passwordReset: true,
      }).resetPassword,
    ).toBeDefined();
  });
});
