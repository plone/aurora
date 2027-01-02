import type { Page } from '@playwright/test';
import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';

const api = process.env.API_PATH || 'http://127.0.0.1:55001/plone';
const PASSWORD = 'the first password';
const NEW_PASSWORD = 'the second password';

let username: string;
let headers: Record<string, string>;

test.beforeEach(async ({ request }) => {
  const admin = await request.post(`${api}/@login`, {
    data: { login: 'admin', password: 'secret' },
    headers: { Accept: 'application/json' },
  });
  const { token } = await admin.json();
  headers = { Accept: 'application/json', Authorization: `Bearer ${token}` };
  username = `changepassword${Date.now()}`;
  const created = await request.post(`${api}/@users`, {
    headers,
    data: {
      username,
      email: `${username}@example.com`,
      password: PASSWORD,
      roles: ['Member'],
    },
  });
  expect(created.ok()).toBe(true);
});

test.afterEach(async ({ request }) => {
  await request.delete(`${api}/@users/${username}`, { headers });
});

const field = (page: Page, name: string) =>
  page.getByLabel(name, { exact: true });

async function fill(page: Page, current: string, next: string, again = next) {
  await field(page, 'Current password').fill(current);
  await field(page, 'New password').fill(next);
  await field(page, 'Confirm new password').fill(again);
}

const submit = (page: Page) =>
  page.getByRole('button', { name: 'Change password' }).click();

async function logIn(page: Page, password: string) {
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill(password);
  await page.getByLabel('Password').press('Enter');
}

const canLogIn = async (page: Page, password: string) =>
  (
    await page.request.post(`${api}/@login`, {
      data: { login: username, password },
      headers: { Accept: 'application/json' },
    })
  ).ok();

test('a user changes their password, and stays logged in', async ({ page }) => {
  await login(page, { username, password: PASSWORD });
  await page.goto('/@@personal-information', { waitUntil: 'networkidle' });
  await page.getByRole('link', { name: 'Change password' }).click();
  await expect(page).toHaveURL(/\/@@change-password$/);
  await expect(page).toHaveTitle('Change password');

  await fill(page, PASSWORD, NEW_PASSWORD);
  await submit(page);
  const status = page.getByRole('status');
  await expect(status).toContainText('Your password has been changed.');
  await expect(status).toBeFocused();
  await expect(field(page, 'Current password')).toHaveValue('');
  await expect(page).toHaveURL(/\/@@change-password$/);

  await page.goto('/@@personal-information');
  await expect(
    page.getByRole('heading', { name: 'Personal information' }),
  ).toBeVisible();

  expect(await canLogIn(page, PASSWORD)).toBe(false);
  await page.goto('/logout');
  await page.goto('/login?return_url=/@@change-password', {
    waitUntil: 'networkidle',
  });
  await logIn(page, NEW_PASSWORD);
  await expect(page).toHaveURL(/\/@@change-password$/);
});

test('a wrong current password changes nothing', async ({ page }) => {
  await login(page, { username, password: PASSWORD });
  await page.goto('/@@change-password', { waitUntil: 'networkidle' });
  await fill(page, 'not my password', NEW_PASSWORD);
  await submit(page);

  const current = field(page, 'Current password');
  await expect(current).toHaveAccessibleDescription(
    'The current password is not correct.',
  );
  await expect(current).toBeFocused();
  await expect(current).toHaveValue('');
  expect(await canLogIn(page, PASSWORD)).toBe(true);

  // The user is still logged in, and can try again.
  await current.fill(PASSWORD);
  await submit(page);
  await expect(page.getByRole('status')).toContainText('has been changed');
});

test('two different new passwords are not sent', async ({ page }) => {
  await login(page, { username, password: PASSWORD });
  await page.goto('/@@change-password', { waitUntil: 'networkidle' });
  await fill(page, PASSWORD, NEW_PASSWORD, 'something else');
  await submit(page);

  await expect(field(page, 'Confirm new password')).toHaveAccessibleDescription(
    /match/,
  );
  await expect(field(page, 'Confirm new password')).toBeFocused();
  expect(await canLogIn(page, PASSWORD)).toBe(true);
});

test('a visitor logs in first, and comes back', async ({ page }) => {
  await page.goto('/@@change-password', { waitUntil: 'networkidle' });
  await expect(page).toHaveURL(/\/login\?return_url=/);
  await logIn(page, PASSWORD);
  await expect(page).toHaveURL(/\/@@change-password$/);
  await expect(field(page, 'Current password')).toBeVisible();
});

test('the form stays when the session is over', async ({ page }) => {
  await login(page, { username, password: PASSWORD });
  await page.goto('/@@change-password', { waitUntil: 'networkidle' });
  await fill(page, PASSWORD, NEW_PASSWORD);
  await page.context().clearCookies({ name: 'aurora_auth' });
  await submit(page);

  await expect(page.getByRole('alert')).toContainText('session has ended');
  await expect(page).toHaveURL(/\/@@change-password$/);
  expect(await canLogIn(page, PASSWORD)).toBe(true);

  await login(page, { username, password: PASSWORD });
  await submit(page);
  await expect(page.getByRole('status')).toContainText('has been changed');
});

test('the page works without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await login(page, { username, password: PASSWORD });
  await page.goto('/@@change-password');
  await fill(page, 'not my password', NEW_PASSWORD);
  await submit(page);
  await expect(
    page.getByText('The current password is not correct.'),
  ).toBeVisible();
  for (const name of ['Current password', 'New password']) {
    await expect(field(page, name)).toHaveValue('');
  }
  await fill(page, PASSWORD, NEW_PASSWORD);
  await submit(page);
  await expect(page.getByRole('status')).toContainText('has been changed');
  await context.close();
});

test('an account from outside the site has no form', async ({ page }) => {
  await login(page);
  await page.goto('/@@change-password');
  await expect(
    page.getByText('Your account is not managed on this site'),
  ).toBeVisible();
  await expect(page.locator('input[type=password]')).toHaveCount(0);
});
