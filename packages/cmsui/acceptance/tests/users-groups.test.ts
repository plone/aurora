import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import { lastEmail } from '../../../tooling/playwright/mail';
import {
  addToGroup,
  createGroup,
  createUser,
} from '../../../tooling/playwright/usersGroups';

const USERS = '/@@controlpanel/users-groups/users';
const GROUPS = '/@@controlpanel/users-groups/groups';
const MEMBERSHIPS = '/@@controlpanel/users-groups/memberships';
const PASSWORD = 'correct horse battery';
const NEW_PASSWORD = 'staple correct horse';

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

/** A sheet, once it has slid in: then it takes the focus. */
async function openedSheet(page: Page, name: string) {
  const sheet = page.getByRole('dialog', { name });
  await expect(sheet).toBeFocused();
  return sheet;
}

/** Follows the link of an email, and logs in with the password chosen there. */
async function choosePassword(page: Page, email: string, username: string) {
  const link = email.match(/\/passwordreset\/\S+/)?.[0];
  expect(link).toBeTruthy();
  await page.context().clearCookies();
  await page.goto(link!);
  const usernameField = page.getByRole('textbox', { name: 'Username' });
  await usernameField.fill(username);
  await page.getByLabel('New password', { exact: true }).fill(NEW_PASSWORD);
  await page.getByLabel('Confirm new password').fill(NEW_PASSWORD);
  await page.getByRole('button', { name: 'Set new password' }).click();
  await expect(page.getByText('Password updated')).toBeVisible();

  await login(page, { username, password: NEW_PASSWORD });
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

  test('finds the only user with a role, further down the list', async ({
    page,
  }) => {
    for (let i = 10; i < 36; i++) {
      await createUser(page, { username: `extra${i}`, fullname: `Extra ${i}` });
    }
    await createUser(page, {
      username: 'zoe',
      fullname: 'Zoe Zimmer',
      roles: ['Manager'],
    });
    await page.goto(USERS);
    await expect(page.getByRole('row', { name: /Extra 10/ })).toBeVisible();
    await expect(page.getByRole('row', { name: /Zoe Zimmer/ })).toHaveCount(0);

    await page.getByRole('button', { name: /Role$/ }).click();
    await page.getByRole('option', { name: 'Manager', exact: true }).click();

    await expect(page.getByRole('row', { name: /Zoe Zimmer/ })).toBeVisible();
    await expect(page.getByRole('row', { name: /Extra/ })).toHaveCount(0);
    await expect(page.getByText('1 user', { exact: true })).toBeVisible();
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
      .getByRole('button', { name: 'Remove News team' })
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

  test('shows its notifications in front of an open sheet', async ({
    page,
  }) => {
    await page.goto(`${GROUPS}/news-team`);
    const sheet = await openedSheet(page, 'News team');
    const toasts = page.getByRole('region', { name: /notification/ });
    const isInFront = () =>
      toasts.evaluate((region) => {
        const { x, y, width, height } = region.getBoundingClientRect();
        return [0.1, 0.5, 0.9].every((part) =>
          region.contains(
            document.elementFromPoint(x + width * part, y + height / 2),
          ),
        );
      });

    // A phone, where the sheet covers the whole screen.
    await page.setViewportSize({ width: 390, height: 844 });
    await sheet.getByRole('button', { name: 'Remove Ann Lee' }).press('Enter');
    await expect(toasts).toBeVisible();
    await expect.poll(isInFront).toBe(true);

    // And above the bar with the Save button.
    await sheet.getByRole('textbox', { name: 'Description' }).fill('Writers');
    const save = sheet.getByRole('button', { name: 'Save' });
    await expect(save).toBeVisible();
    await expect
      .poll(async () => {
        const toast = (await toasts.boundingBox())!;
        return toast.y + toast.height <= (await save.boundingBox())!.y;
      })
      .toBe(true);

    // Closing the toast leaves the sheet open.
    await toasts.getByRole('button', { name: 'Close' }).click();
    await expect(toasts).toHaveCount(0);
    await expect(sheet).toBeVisible();
  });

  test('asks before losing changes', async ({ page }) => {
    await page.goto(USERS);
    await page.getByRole('rowheader', { name: /Ann Lee/ }).click();
    const sheet = await openedSheet(page, 'Ann Lee');
    await sheet.getByRole('textbox', { name: 'Location' }).fill('Bonn');

    await page.goBack();

    const question = page.getByRole('alertdialog');
    await expect(question).toContainText('Location: Bonn');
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
    await dialog
      .getByLabel(/^Password/)
      .last()
      .fill(PASSWORD);
    await dialog.getByLabel(/^Confirm password/).fill(PASSWORD);
    await dialog.getByRole('combobox', { name: /Add to group/ }).fill('news');
    await page.getByRole('option', { name: 'News team' }).click();
    await dialog.getByRole('button', { name: 'Create user' }).click();

    // In the list, the first one.
    const cleo = page.getByRole('row', { name: /Cleo Park/ });
    await expect(cleo).toContainText('New');
    await expect(page.getByRole('row').nth(1)).toContainText('Cleo Park');
    await page.goto(`${USERS}/cleo`);
    const sheet = await openedSheet(page, 'Cleo Park');
    await expect(
      sheet.getByRole('button', { name: 'Remove News team' }),
    ).toBeVisible();

    await sheet.getByRole('button', { name: 'Delete user…' }).press('Enter');
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Delete user', exact: true })
      .click();
    await expect(page).toHaveURL(new RegExp(`${USERS}$`));
    await expect(page.getByRole('row', { name: /Ann Lee/ })).toBeVisible();
    await expect(page.getByRole('row', { name: /Cleo Park/ })).toHaveCount(0);
  });

  test('sends a new user a link to choose their password', async ({ page }) => {
    await page.goto(USERS);
    await page.getByRole('button', { name: 'Add user' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add user' });
    await dialog.getByRole('textbox', { name: 'Full name' }).fill('Cleo Park');
    await dialog
      .getByRole('textbox', { name: 'Email' })
      .fill('cleo@example.com');
    await dialog.getByRole('textbox', { name: 'Username' }).fill('cleo');
    await expect(
      dialog.getByRole('radio', { name: /^Send a link to set the password/ }),
    ).toBeChecked();
    await dialog.getByRole('button', { name: 'Create user' }).click();
    await expect(page.getByRole('row', { name: /Cleo Park/ })).toBeVisible();

    const email = await lastEmail(page);
    expect(email).toContain('To: cleo@example.com');
    await choosePassword(page, email, 'cleo');
  });

  test('sends a user a link to reset their password', async ({ page }) => {
    await page.goto(`${USERS}/bob`);
    const sheet = await openedSheet(page, 'Bob Stone');

    await sheet
      .getByRole('button', { name: 'Send password reset link' })
      .press('Enter');

    await expect.poll(() => lastEmail(page)).toContain('To: bob@example.com');
    await choosePassword(page, await lastEmail(page), 'bob');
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
      sheet.getByRole('button', { name: 'Delete user…' }),
    ).toBeDisabled();
    await expect(
      sheet.getByRole('checkbox', { name: 'Manager', exact: true }),
    ).toBeDisabled();
  });

  test("keeps the site's last Manager, also from Plone's own admin", async ({
    page,
  }) => {
    const manager = (username: string, fullname: string) =>
      createUser(page, { username, fullname, roles: ['Manager'] });
    await manager('maggie', 'Maggie Moss');
    await page.goto(`${USERS}/maggie`);
    let sheet = await openedSheet(page, 'Maggie Moss');
    const deleteUser = () =>
      sheet.getByRole('button', { name: 'Delete user…' });
    await expect(deleteUser()).toBeDisabled();
    await expect(
      sheet.getByText('The site would have no Manager left.').first(),
    ).toBeVisible();

    // With another one, she can be deleted, and then the other one can't.
    await manager('max', 'Max Moor');
    await page.reload();
    sheet = await openedSheet(page, 'Maggie Moss');
    await deleteUser().press('Enter');
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Delete user', exact: true })
      .click();
    await expect(page).toHaveURL(new RegExp(`${USERS}$`));
    await expect(page.getByRole('row', { name: /Maggie Moss/ })).toHaveCount(0);

    await page.goto(`${USERS}/max`);
    sheet = await openedSheet(page, 'Max Moor');
    await expect(deleteUser()).toBeDisabled();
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
    await expect(sheet).toContainText('Read-only for you');
    await expect(
      sheet.getByRole('textbox', { name: 'Email' }),
    ).not.toBeEditable();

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

  test('edits a group, keeping inherited roles inherited', async ({ page }) => {
    await createGroup(page, {
      groupname: 'press',
      title: 'Press',
      roles: ['Contributor'],
    });
    await page.goto(GROUPS);
    await page.getByRole('rowheader', { name: /News team/ }).click();
    await expect(page).toHaveURL(new RegExp(`${GROUPS}/news-team$`));
    let sheet = await openedSheet(page, 'News team');

    // A group in the group: found by typing, and added at once.
    await sheet.getByRole('combobox', { name: /Add members/ }).fill('press');
    await page.getByRole('option', { name: /Press/ }).click();
    await expect(
      sheet.getByRole('button', { name: 'Remove Press' }),
    ).toBeVisible();

    await page.goto(`${GROUPS}/press`);
    sheet = await openedSheet(page, 'Press');
    await expect(sheet.getByRole('checkbox', { name: 'Editor' })).toBeChecked();
    await expect(
      sheet.getByRole('checkbox', { name: 'Editor' }),
    ).toBeDisabled();
    await sheet.getByRole('textbox', { name: 'Description' }).fill('Releases');
    // With the keyboard: Playwright scrolls what it clicks out from under the
    // save bar, which swipes the sheet away.
    await sheet.getByRole('checkbox', { name: 'Reviewer' }).press('Space');
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(sheet.getByText(/^Unsaved changes/)).toHaveCount(0);

    // Out of the group, its role is gone: it was never saved as Press' own.
    await page.goto(`${GROUPS}/news-team`);
    sheet = await openedSheet(page, 'News team');
    await sheet.getByRole('button', { name: 'Remove Press' }).press('Enter');
    await expect(
      sheet.getByRole('button', { name: 'Remove Press' }),
    ).toHaveCount(0);
    await page.goto(`${GROUPS}/press`);
    sheet = await openedSheet(page, 'Press');
    await expect(
      sheet.getByRole('textbox', { name: 'Description' }),
    ).toHaveValue('Releases');
    await expect(
      sheet.getByRole('checkbox', { name: 'Editor' }),
    ).not.toBeChecked();
    await expect(
      sheet.getByRole('checkbox', { name: 'Reviewer' }),
    ).toBeChecked();
    await expect(
      sheet.getByRole('checkbox', { name: 'Contributor' }),
    ).toBeChecked();
  });

  test('adds a group, its members, and deletes it', async ({ page }) => {
    await page.goto(GROUPS);
    await page.getByRole('button', { name: 'Add group' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add group' });
    await dialog.getByRole('textbox', { name: 'Title' }).fill('Web team');
    await expect(dialog.getByRole('textbox', { name: 'Group id' })).toHaveValue(
      'web-team',
    );
    await dialog.getByRole('button', { name: 'Create group' }).click();

    const sheet = await openedSheet(page, 'Web team');
    // With the keyboard only.
    const members = sheet.getByRole('combobox', { name: /Add members/ });
    await members.fill('bob');
    await expect(page.getByRole('option', { name: /Bob Stone/ })).toBeVisible();
    await members.press('ArrowDown');
    await members.press('Enter');
    await expect(
      sheet.getByRole('button', { name: 'Remove Bob Stone' }),
    ).toBeVisible();

    await sheet.getByRole('button', { name: 'Delete group…' }).press('Enter');
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Delete group', exact: true })
      .click();
    await expect(page).toHaveURL(new RegExp(`${GROUPS}$`));
    await expect(page.getByRole('row', { name: /News team/ })).toBeVisible();
    await expect(page.getByRole('row', { name: /Web team/ })).toHaveCount(0);
  });

  test("deletes a group, and a new one with its id doesn't get its parent's roles", async ({
    page,
  }) => {
    await createGroup(page, { groupname: 'interns', title: 'Interns' });
    await addToGroup(page, 'news-team', 'interns');
    await page.goto(`${GROUPS}/interns`);
    const sheet = await openedSheet(page, 'Interns');
    await sheet.getByRole('button', { name: 'Delete group…' }).press('Enter');
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Delete group', exact: true })
      .click();
    await expect(page).toHaveURL(new RegExp(`${GROUPS}$`));
    await expect(page.getByRole('row', { name: /Interns/ })).toHaveCount(0);

    await createGroup(page, { groupname: 'interns', title: 'New interns' });
    await page.goto(GROUPS);
    const row = page.getByRole('row', { name: /New interns/ });
    await expect(row).toBeVisible();
    await expect(row).not.toContainText('Editor');
  });

  test('keeps groups of Managers from a Site Administrator', async ({
    page,
  }) => {
    await createUser(page, {
      username: 'sam',
      password: PASSWORD,
      roles: ['Member', 'Site Administrator'],
    });
    await login(page, { username: 'sam', password: PASSWORD });
    await page.goto(`${GROUPS}/Administrators`);

    const sheet = await openedSheet(page, 'Administrators');
    await expect(
      sheet.getByRole('button', { name: 'Delete group…' }),
    ).toBeDisabled();
    await expect(sheet.getByRole('combobox')).toHaveCount(0);

    // Plone refuses it too, whatever the page offers.
    const status = await page.evaluate(async () => {
      const response = await fetch('/@users-groups/@change-members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: 'Administrators', changes: { bob: true } }),
      });
      return response.status;
    });
    expect(status).toBe(400);
  });

  test('changes several users at once', async ({ page }) => {
    await page.goto(USERS);
    // On the row, like the keyboard: when the table updates, it can move the
    // focus from a checkbox to another row, and Space selects that one.
    const select = (name: RegExp) =>
      page.getByRole('row', { name }).press('Space');

    // Ann has the role from her group already: she is left out.
    await select(/Ann Lee/);
    await select(/Bob Stone/);
    await page.getByRole('button', { name: 'Assign role…' }).click();
    let dialog = page.getByRole('dialog', { name: /^Assign / });
    await dialog.getByRole('button', { name: /Role/ }).first().click();
    await page.getByRole('option', { name: 'Editor' }).click();
    await expect(dialog).toHaveAccessibleName('Assign Editor to 1 user?');
    await dialog.getByRole('button', { name: 'Assign to 1 user' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(
      page.getByText('1 updated, 1 skipped, 0 failed'),
    ).toBeVisible();
    await expect(page.getByRole('row', { name: /Bob Stone/ })).toContainText(
      'Editor',
    );

    await select(/Bob Stone/);
    await page.getByRole('button', { name: 'Add to group…' }).press('Enter');
    dialog = page.getByRole('dialog', { name: /^Add / });
    await dialog.getByRole('combobox', { name: /Group/ }).fill('news');
    await page.getByRole('option', { name: 'News team' }).click();
    await dialog.getByRole('button', { name: 'Add 1 user' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('row', { name: /Bob Stone/ })).toContainText(
      'News team',
    );

    await select(/Ann Lee/);
    await select(/Bob Stone/);
    await page.getByRole('button', { name: 'More…' }).press('Enter');
    await page.getByRole('menuitem', { name: 'Delete users…' }).press('Enter');
    dialog = page.getByRole('alertdialog', { name: 'Delete 2 users?' });
    await dialog.getByRole('button', { name: 'Delete 2 users' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('row', { name: /Ann Lee/ })).toHaveCount(0);
    await expect(page.getByRole('row', { name: /Bob Stone/ })).toHaveCount(0);
  });

  test('changes memberships in the grid with the keyboard', async ({
    page,
  }) => {
    await page.goto(USERS);
    await page.getByRole('tab', { name: 'Memberships' }).click();
    await expect(page).toHaveURL(new RegExp(`${MEMBERSHIPS}$`));
    await page.getByRole('searchbox', { name: 'Search groups' }).fill('news');
    await expect(page).toHaveURL(/\?groups=news$/);

    const ann = page.getByRole('checkbox', { name: 'Ann Lee, News team' });
    const bob = page.getByRole('checkbox', { name: 'Bob Stone, News team' });
    await expect(ann).toBeChecked();
    await expect(bob).not.toBeChecked();
    // Into the grid as a person would: a scripted focus() isn't the same.
    await page.getByRole('option', { name: 'All users' }).focus();
    await page.keyboard.press('Tab');
    // The row, its name, its first cell.
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(ann).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(bob).toBeFocused();
    await page.keyboard.press('Space');
    await expect(page.getByText('Bob Stone added to News team')).toBeAttached();
    await expect(bob).toBeFocused();

    // What Plone has, and the filters from the URL.
    await page.reload();
    await expect(bob).toBeChecked();
    await expect(
      page.getByRole('checkbox', { name: /, Reviewers$/ }),
    ).toHaveCount(0);
  });

  test('removes all the listed users from a group', async ({ page }) => {
    await page.goto(`${MEMBERSHIPS}?group=news-team`);
    const ann = page.getByRole('checkbox', { name: 'Ann Lee, News team' });
    await expect(ann).toBeChecked();
    await expect(page.getByRole('checkbox', { name: /Bob Stone/ })).toHaveCount(
      0,
    );
    await page.getByRole('button', { name: 'Actions for News team' }).click();
    await page
      .getByRole('menuitem', { name: 'Remove all listed users…' })
      .click();
    const dialog = page.getByRole('dialog', {
      name: 'Remove 1 user from News team?',
    });
    await expect(dialog).toContainText('They lose these roles');
    await dialog.getByRole('button', { name: 'Remove 1 user' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(ann).toHaveCount(0);
  });

  test('keeps a Site Administrator in the group that makes them one', async ({
    page,
  }) => {
    await createUser(page, {
      username: 'sam',
      fullname: 'Sam Hill',
      password: PASSWORD,
      groups: ['Site Administrators'],
    });
    await login(page, { username: 'sam', password: PASSWORD });
    await page.goto(`${MEMBERSHIPS}?search=sam`);

    const own = page.getByRole('checkbox', {
      name: 'Sam Hill, Site Administrators',
    });
    await expect(own).toBeChecked();
    await expect(own).toHaveAttribute('aria-disabled', 'true');
    await expect(own).toHaveAccessibleDescription(/remove your own access/);
    await expect(
      page.getByRole('checkbox', { name: 'Sam Hill, Administrators' }),
    ).toHaveAccessibleDescription(/gives the Manager role/);
  });

  test('exports users, and imports a file with problems', async ({ page }) => {
    await page.goto(USERS);
    const downloading = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export CSV' }).click();
    const file = await (await downloading).path();
    const exported = await readFile(file, 'utf-8');
    expect(exported).toMatch(/^id,username,fullname,email,roles,groups/);
    expect(exported).toContain('ann,ann,Ann Lee');

    await page.getByRole('button', { name: 'Import users…' }).click();
    const dialog = page.getByRole('dialog');
    const choosing = page.waitForEvent('filechooser');
    await dialog.getByRole('button', { name: 'Choose file…' }).click();
    // The exported users are there already. The last new one Plone refuses,
    // because of the password.
    await (
      await choosing
    ).setFiles({
      name: 'new.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(
        `username,fullname,email,password,roles,groups
ann,Ann Lee,ann@example.com,${PASSWORD},,
eve,Eve Müller,eve@example.com,${PASSWORD},"Editor, Member","AuthenticatedUsers, news-team"
dan,Dan Hall,dan@example.com,short,Member,
`,
      ),
    });
    await expect(dialog).toContainText('Rows ready: 2. Left out: 1');
    await expect(dialog.getByRole('row', { name: /ann/ })).toContainText(
      'The site already has this user',
    );
    await dialog.getByRole('button', { name: 'Create 2 users' }).click();
    await expect(dialog).toContainText('1 created, 1 failed, 0 not imported');
    await expect(dialog).toContainText(/Row 4 \(dan\): .*8 characters/);
    await dialog.getByRole('button', { name: 'Show the new user' }).click();

    // The group's role is still only the group's.
    const eve = page.getByRole('row', { name: /Eve Müller/ });
    await expect(eve).toContainText('New');
    await expect(eve).toContainText('News team');
    await expect(
      eve.getByRole('button', { name: 'Editor. Inherited from News team' }),
    ).toBeVisible();
    await expect(page.getByRole('row', { name: /Dan Hall/ })).toHaveCount(0);
  });

  test('works on a small screen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(USERS);
    const users = page.getByRole('list', { name: 'Users' });
    await expect(users.getByRole('link', { name: 'Ann Lee' })).toBeVisible();

    await page.getByRole('button', { name: 'Filters' }).click();
    const filters = await openedSheet(page, 'Filters');
    await filters.getByRole('button', { name: /Group/ }).press('Enter');
    await page.getByRole('option', { name: 'News team' }).press('Enter');
    await page.getByRole('button', { name: 'Show results' }).press('Enter');
    await expect(
      page.getByRole('button', { name: 'Filters · 1' }),
    ).toBeVisible();
    await expect(users.getByRole('listitem')).toHaveCount(1);

    // A list of switches instead of the grid.
    await page.goto(MEMBERSHIPS);
    await page.getByRole('button', { name: 'Ann Lee' }).click();
    const member = page.getByRole('switch', { name: /^News team/ });
    await expect(member).toBeChecked();
    await member.press('Space');
    await expect(
      page.getByText('Ann Lee removed from News team'),
    ).toBeAttached();
    await expect(member).not.toBeChecked();
  });

  test("takes over the URLs of Volto's control panels", async ({ page }) => {
    await page.goto('/@@controlpanel/users');

    await expect(page).toHaveURL(new RegExp(`${USERS}$`));

    await page.goto('/@@controlpanel/groups');

    await expect(page).toHaveURL(new RegExp(`${GROUPS}$`));
  });
});
