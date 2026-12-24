import type { Page } from '@playwright/test';
import { expect, test } from '../../../tooling/playwright/test';
import { accessibilityProblems } from '../../../tooling/playwright/accessibility';
import { login } from '../../../tooling/playwright/login';
import {
  createGroup,
  createUser,
} from '../../../tooling/playwright/usersGroups';

// The screens of the users and groups control panel, checked with axe: the
// flows, with the keyboard among others, are in `users-groups.test.ts`.

const PANEL = '/@@controlpanel/users-groups';

test.beforeEach(async ({ page }) => {
  await createGroup(page, {
    groupname: 'news-team',
    title: 'News team',
    roles: ['Editor'],
  });
  await createUser(page, {
    username: 'ann',
    fullname: 'Ann Lee',
    roles: ['Member', 'Reviewer'],
    groups: ['news-team'],
  });
  await createUser(page, { username: 'bob', fullname: 'Bob Stone' });
  await login(page);
});

const screens: Record<string, (page: Page) => Promise<void>> = {
  'the users': async (page) => {
    await page.goto(`${PANEL}/users`);
    await expect(page.getByText('Ann Lee').first()).toBeVisible();
  },
  'a user': async (page) => {
    await page.goto(`${PANEL}/users/ann`);
    await expect(page.getByRole('dialog', { name: 'Ann Lee' })).toBeFocused();
  },
  'adding a user': async (page) => {
    await page.goto(`${PANEL}/users`);
    await page.getByRole('button', { name: 'Add user' }).click();
    await expect(page.getByRole('dialog', { name: 'Add user' })).toBeVisible();
  },
  'the groups': async (page) => {
    await page.goto(`${PANEL}/groups`);
    await expect(page.getByText('News team').first()).toBeVisible();
  },
  'a group': async (page) => {
    await page.goto(`${PANEL}/groups/news-team`);
    await expect(page.getByRole('dialog', { name: 'News team' })).toBeFocused();
  },
  'the memberships': async (page) => {
    await page.goto(`${PANEL}/memberships`);
    await expect(page.getByText('Ann Lee').first()).toBeVisible();
  },
};

for (const [name, open] of Object.entries(screens)) {
  test(`${name}: no accessibility problems`, async ({ page }) => {
    await open(page);

    expect(await accessibilityProblems(page)).toEqual([]);
  });

  test(`${name}: no accessibility problems at 200% zoom`, async ({ page }) => {
    // What is left of a 1280 by 900 window.
    await page.setViewportSize({ width: 640, height: 450 });
    await open(page);

    expect(await accessibilityProblems(page)).toEqual([]);
    // Nothing to scroll sideways, besides what has its own scrollbar.
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
  });
}

test('several selected users: no accessibility problems', async ({ page }) => {
  await page.goto(`${PANEL}/users`);
  for (const name of [/Ann Lee/, /Bob Stone/]) {
    await page.getByRole('row', { name }).getByRole('checkbox').press('Space');
  }
  await expect(page.getByText('2 selected')).toBeVisible();

  expect(await accessibilityProblems(page)).toEqual([]);
});
