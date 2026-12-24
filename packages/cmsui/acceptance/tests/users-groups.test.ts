import type { Page } from '@playwright/test';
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

/** A user's sheet, once it has slid in: then it takes the focus. */
async function openedSheet(page: Page, name: string) {
  const sheet = page.getByRole('dialog', { name });
  await expect(sheet).toBeFocused();
  return sheet;
}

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

  test('edits a user, keeping inherited roles inherited', async ({ page }) => {
    await page.goto(USERS);
    await page.getByRole('rowheader', { name: /Ann Lee/ }).click();

    await expect(page).toHaveURL(new RegExp(`${USERS}/ann$`));
    const sheet = await openedSheet(page, 'Ann Lee');
    await expect(
      sheet.getByRole('checkbox', { name: 'Editor' }),
    ).toBeDisabled();
    await sheet.getByRole('textbox', { name: 'Location' }).fill('Bonn');
    await sheet.getByText('Contributor', { exact: true }).click();
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(sheet.getByText(/^Unsaved changes/)).toHaveCount(0);

    // Leaving the group takes its role away: it was never made direct.
    // With the keyboard: the toast's transition covers the page for a moment,
    // and Playwright then scrolls what it clicks, which swipes the sheet away.
    await sheet
      .getByRole('button', { name: 'Remove from News team' })
      .press('Enter');
    await sheet.getByRole('button', { name: 'Save' }).press('Enter');
    await expect(sheet.getByText(/^Unsaved changes/)).toHaveCount(0);
    await page.reload();
    await openedSheet(page, 'Ann Lee');
    await expect(sheet.getByRole('textbox', { name: 'Location' })).toHaveValue(
      'Bonn',
    );
    await expect(
      sheet.getByRole('checkbox', { name: 'Editor' }),
    ).not.toBeChecked();
    await expect(
      sheet.getByRole('checkbox', { name: 'Contributor' }),
    ).toBeChecked();
    await expect(
      sheet.getByRole('checkbox', { name: 'Reviewer' }),
    ).toBeChecked();
  });

  test('asks before losing changes', async ({ page }) => {
    await page.goto(USERS);
    await page.getByRole('rowheader', { name: /Ann Lee/ }).click();
    const sheet = await openedSheet(page, 'Ann Lee');
    await sheet.getByRole('textbox', { name: 'Location' }).fill('Bonn');

    await page.goBack();

    const question = page.getByRole('alertdialog');
    await expect(question).toContainText('Profile');
    await question.getByRole('button', { name: 'Keep editing' }).click();
    await expect(question).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`${USERS}/ann$`));
    await page.keyboard.press('Escape');
    await question.getByRole('button', { name: 'Discard changes' }).click();
    await expect(page).toHaveURL(new RegExp(`${USERS}$`));
    await expect(sheet).toHaveCount(0);
    await expect(
      page.getByRole('row', { name: /Ann Lee/ }).locator(':focus'),
    ).toHaveCount(1);
  });

  test('adds a user to a group, and deletes them', async ({ page }) => {
    await page.goto(USERS);
    await page.getByRole('button', { name: 'Add user' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add user' });
    await dialog.getByRole('textbox', { name: 'Full name' }).fill('Cleo Park');
    await dialog
      .getByRole('textbox', { name: 'Email' })
      .fill('cleo@example.com');
    await dialog.getByRole('textbox', { name: 'Username' }).fill('cleo');
    await dialog.getByText('Set the password now').click();
    await dialog.locator('input[type=password]').fill(PASSWORD);
    await dialog.getByRole('combobox', { name: /Add to a group/ }).fill('news');
    await page.getByRole('option', { name: 'News team' }).click();
    await dialog.getByRole('button', { name: 'Add', exact: true }).click();

    const sheet = await openedSheet(page, 'Cleo Park');
    await expect(
      sheet.getByRole('button', { name: 'Remove from News team' }),
    ).toBeVisible();

    await sheet.getByRole('button', { name: 'Delete user' }).press('Enter');
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Delete user' })
      .click();
    await expect(page).toHaveURL(new RegExp(`${USERS}$`));
    await expect(page.getByRole('row', { name: /Ann Lee/ })).toBeVisible();
    await expect(page.getByRole('row', { name: /Cleo Park/ })).toHaveCount(0);
  });

  test("doesn't let administrators delete themselves", async ({ page }) => {
    await createUser(page, {
      username: 'max',
      fullname: 'Max Boss',
      password: PASSWORD,
      roles: ['Member', 'Manager'],
    });
    await login(page, { username: 'max', password: PASSWORD });
    await page.goto(`${USERS}/max`);

    const sheet = await openedSheet(page, 'Max Boss');
    await expect(
      sheet.getByRole('button', { name: 'Delete user' }),
    ).toBeDisabled();
    await expect(
      sheet.getByRole('checkbox', { name: 'Manager', exact: true }),
    ).toBeDisabled();
  });

  test('shows a Manager to a Site Administrator, read-only', async ({
    page,
  }) => {
    await createUser(page, {
      username: 'max',
      fullname: 'Max Boss',
      roles: ['Member', 'Manager'],
    });
    await createUser(page, {
      username: 'sam',
      password: PASSWORD,
      roles: ['Member', 'Site Administrator'],
    });
    await login(page, { username: 'sam', password: PASSWORD });
    await page.goto(`${USERS}/max`);

    const sheet = await openedSheet(page, 'Max Boss');
    await expect(sheet.getByRole('textbox', { name: 'Email' })).toBeDisabled();

    // Plone refuses it too, whatever the page offers.
    const status = await page.evaluate(async () => {
      const response = await fetch('/@users-groups/@update-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: 'bob',
          changes: { roles: { Manager: true } },
        }),
      });
      return response.status;
    });
    expect(status).toBe(403);
  });

  test("takes over the URLs of Volto's control panels", async ({ page }) => {
    await page.goto('/@@controlpanel/users');

    await expect(page).toHaveURL(new RegExp(`${USERS}$`));
  });
});
