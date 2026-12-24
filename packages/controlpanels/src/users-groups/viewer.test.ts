import { createUsersGroupsMockDriver } from './mock/createMockDriver';
import type { Viewer } from './types';
import { loadViewer } from './viewer';

const FEW = { manyUsers: false };
/** Plone's own admin: the site doesn't know it. */
const root: Viewer = { id: 'root', roles: ['Manager'], groups: [] };
/** The same, as a real Plone answers: found, but without groups. */
const admin: Viewer = { id: 'admin', roles: ['Manager'], groups: [] };

describe('loadViewer', () => {
  it('reads the viewer again', async () => {
    const driver = createUsersGroupsMockDriver();
    expect(
      await loadViewer(driver, { id: 'marco', roles: [], groups: [] }, FEW),
    ).toMatchObject({
      id: 'marco',
      roles: expect.arrayContaining(['Manager']),
      groups: ['Administrators'],
    });
  });

  it.each([admin, root])(
    "finds the site's Managers for a Manager from outside it: $id",
    async (outsider) => {
      const driver = createUsersGroupsMockDriver();
      const viewer = await loadViewer(driver, outsider, FEW);
      expect(viewer).toMatchObject(outsider);
      expect(viewer.siteManagers?.map(({ id }) => id)).toEqual(['marco']);
    },
  );

  it("doesn't look for them for a Manager of the site without groups, nor when nothing on screen concerns them", async () => {
    const driver = createUsersGroupsMockDriver();
    const searchUsers = vi.spyOn(driver, 'searchUsers');
    await driver.updateUser('alice', { roles: { Manager: true } });
    const alice = { id: 'alice', roles: ['Manager'], groups: [] };
    expect(await loadViewer(driver, alice, FEW)).not.toHaveProperty(
      'siteManagers',
    );
    expect(
      await loadViewer(driver, admin, {
        ...FEW,
        concernsManagers: () => Promise.resolve(false),
      }),
    ).not.toHaveProperty('siteManagers');
    expect(searchUsers).not.toHaveBeenCalled();
  });

  it("doesn't list the users when there are many, or for anyone else", async () => {
    const driver = createUsersGroupsMockDriver();
    const searchUsers = vi.spyOn(driver, 'searchUsers');
    expect(await loadViewer(driver, root, { manyUsers: true })).toBe(root);
    const outsider = { ...root, roles: ['Site Administrator'] };
    expect(await loadViewer(driver, outsider, FEW)).toBe(outsider);
    expect(searchUsers).not.toHaveBeenCalled();
  });

  it('keeps the viewer when they cannot be read', async () => {
    const driver = createUsersGroupsMockDriver();
    driver.getUser = () => Promise.reject(new Error('Down'));
    expect(await loadViewer(driver, root, FEW)).toBe(root);
  });
});
