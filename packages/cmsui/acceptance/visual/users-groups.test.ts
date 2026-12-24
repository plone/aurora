import type { Page } from '@playwright/test';
import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import {
  addToGroup,
  createGroup,
  createUser,
} from '../../../tooling/playwright/usersGroups';
import { settle } from '../../../tooling/playwright/visual';

// The screens of the users and groups control panel.

const PANEL = '/@@controlpanel/users-groups';

test.beforeEach(async ({ page }) => {
  await createGroup(page, {
    groupname: 'news-team',
    title: 'News team',
    roles: ['Editor'],
  });
  await createGroup(page, { groupname: 'press', title: 'Press office' });
  await addToGroup(page, 'news-team', 'press');
  await createUser(page, {
    username: 'ann',
    fullname: 'Ann Lee',
    roles: ['Member', 'Reviewer'],
    groups: ['news-team'],
  });
  await createUser(page, {
    username: 'bob',
    fullname: 'Bob Stone',
    groups: ['press'],
  });
  await login(page);
});

async function shot(page: Page, name: string) {
  // No hover from the last click.
  await page.mouse.move(0, 0);
  await settle(page);

  await expect(page).toHaveScreenshot(name);
}

test('Users and groups: users', async ({ page }) => {
  await page.goto(`${PANEL}/users`);
  await expect(page.getByRole('row', { name: /Ann Lee/ })).toBeVisible();

  await shot(page, 'users-groups-users.png');
});

test('Users and groups: selected users', async ({ page }) => {
  await page.goto(`${PANEL}/users`);
  const ann = page.getByRole('row', { name: /Ann Lee/ });
  await ann.getByRole('checkbox').press('Space');
  await expect(page.getByText('1 selected')).toBeVisible();
  // The focus ring of the row isn't always there.
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());

  await shot(page, 'users-groups-selected.png');
});

test('Users and groups: a user', async ({ page }) => {
  await page.goto(`${PANEL}/users/ann`);
  await expect(page.getByRole('dialog', { name: 'Ann Lee' })).toBeFocused();

  await shot(page, 'users-groups-user.png');
});

test('Users and groups: groups', async ({ page }) => {
  await page.goto(`${PANEL}/groups`);
  await expect(page.getByRole('row', { name: /News team/ })).toBeVisible();

  await shot(page, 'users-groups-groups.png');
});

test('Users and groups: a group', async ({ page }) => {
  await page.goto(`${PANEL}/groups/news-team`);
  await expect(page.getByRole('dialog', { name: 'News team' })).toBeFocused();

  await shot(page, 'users-groups-group.png');
});

test('Users and groups: memberships', async ({ page }) => {
  await page.goto(`${PANEL}/memberships`);
  await expect(page.getByRole('row', { name: /Ann Lee/ })).toBeVisible();

  await shot(page, 'users-groups-memberships.png');
});

test('Users and groups: users on a small screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${PANEL}/users`);
  await expect(page.getByRole('link', { name: 'Ann Lee' })).toBeVisible();

  await shot(page, 'users-groups-small-users.png');
});

test('Users and groups: memberships on a small screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${PANEL}/memberships`);
  await page.getByRole('button', { name: 'Ann Lee' }).click();
  await expect(page.getByRole('switch', { name: /^News team/ })).toBeVisible();

  await shot(page, 'users-groups-small-memberships.png');
});
