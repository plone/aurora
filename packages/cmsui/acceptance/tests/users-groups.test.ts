import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import {
  createGroup,
  createUser,
} from '../../../tooling/playwright/usersGroups';

const USERS = '/@@controlpanel/users-groups/users';
const PASSWORD = 'correct horse battery';

test('As an anonymous visitor, I cannot open the users and groups control panel', async ({
  page,
}) => {
  await page.goto(USERS);

  await expect(page).toHaveURL(/\/login/);
});

test('As a member, I cannot open the users and groups control panel', async ({
  page,
}) => {
  await createUser(page, { username: 'mia', password: PASSWORD });
  await login(page, { username: 'mia', password: PASSWORD });

  const response = await page.goto(USERS);

  expect(response?.status()).toBe(403);
});

test.describe('The users and groups control panel', () => {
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

  test('opens from the overview', async ({ page }) => {
    await page.goto('/@@controlpanel');

    await page.getByRole('link', { name: /^Users and groups/ }).click();

    await expect(page).toHaveURL(new RegExp(`${USERS}$`));
    await expect(
      page.getByRole('heading', { level: 1, name: 'Users and groups' }),
    ).toBeVisible();
  });

  test('says which roles come from a group', async ({ page }) => {
    await page.goto(USERS);

    const ann = page.getByRole('row', { name: /Ann Lee/ });
    await expect(ann).toContainText('Reviewer');
    await expect(
      ann.getByRole('button', { name: 'Editor. Inherited from News team' }),
    ).toBeVisible();
  });

  test('finds a user', async ({ page }) => {
    await page.goto(USERS);
    await expect(page.getByRole('row', { name: /Ann Lee/ })).toBeVisible();

    await page.getByRole('searchbox').fill('bob');

    await expect(page.getByRole('row', { name: /Ann Lee/ })).toHaveCount(0);
    await expect(page.getByRole('row', { name: /Bob Stone/ })).toBeVisible();
  });

  test("takes over the URLs of Volto's control panels", async ({ page }) => {
    await page.goto('/@@controlpanel/users');

    await expect(page).toHaveURL(new RegExp(`${USERS}$`));
  });
});
