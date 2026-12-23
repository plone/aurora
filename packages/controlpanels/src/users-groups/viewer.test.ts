import { createUsersGroupsMockDriver } from './mock/createMockDriver';
import type { Viewer } from './types';
import { loadViewer } from './viewer';

const FEW = { manyUsers: false };
/** Plone's own admin: the site doesn't know it. */
const root: Viewer = { id: 'root', roles: ['Manager'], groups: [] };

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

  it("finds the site's Managers for a Manager from outside it", async () => {
    const driver = createUsersGroupsMockDriver();
    const viewer = await loadViewer(driver, root, FEW);
    expect(viewer).toMatchObject(root);
    expect(viewer.siteManagers?.map(({ id }) => id).sort()).toEqual([
      'admin',
      'marco',
    ]);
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
