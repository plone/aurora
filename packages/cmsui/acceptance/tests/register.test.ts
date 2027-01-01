import type { APIRequestContext, Page } from '@playwright/test';
import { expect, test } from '../../../tooling/playwright/test';

const API_PATH = process.env.API_PATH || 'http://127.0.0.1:55001/plone';

const headers = {
  Accept: 'application/json',
  Authorization: `Basic ${Buffer.from('admin:secret').toString('base64')}`,
};

async function setSecurity(
  request: APIRequestContext,
  data: Record<string, boolean>,
) {
  const response = await request.patch(`${API_PATH}/@controlpanels/security`, {
    headers,
    data,
  });
  expect(response.ok()).toBe(true);
}

// What is typed before React takes over the field gets lost.
async function fillFullName(page: Page) {
  const field = page.getByLabel('Full name');
  await field.evaluate(async (element) => {
    while (!Object.keys(element).some((key) => key.startsWith('__react'))) {
      await new Promise(requestAnimationFrame);
    }
  });
  await field.fill('Jane Doe');
}

test('Registration is closed by default', async ({ page }) => {
  await page.goto('/login', { waitUntil: 'networkidle' });
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign up' })).toHaveCount(0);

  await page.goto('/register');
  await expect(
    page.getByRole('heading', { name: 'Registration is closed' }),
  ).toBeVisible();
  await expect(page.locator('form')).toHaveCount(0);
});

test('As a visitor I can register with a username', async ({
  page,
  request,
}) => {
  await setSecurity(request, { enable_self_reg: true });

  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByRole('link', { name: 'Sign up' }).click();
  await expect(page).toHaveURL(/\/register$/);
  await expect(page.getByLabel('Password')).toHaveCount(0);

  // A refused username is explained, and the form can be sent again.
  await fillFullName(page);
  await page.getByLabel('Username').fill('admin');
  await page.getByLabel('Email').fill('jane@example.org');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('alert')).toContainText('already in use');

  await page.getByLabel('Username').fill('jane');
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(
    page.getByRole('heading', { name: 'Your account has been created' }),
  ).toBeFocused();
  await expect(page.getByText('Check your inbox')).toBeVisible();
  const user = await request.get(`${API_PATH}/@users/jane`, { headers });
  expect(await user.json()).toMatchObject({
    username: 'jane',
    fullname: 'Jane Doe',
    email: 'jane@example.org',
    roles: ['Member'],
  });
});

test('As a visitor I can register with my email address as login name and choose my password', async ({
  page,
  request,
}) => {
  await setSecurity(request, {
    enable_self_reg: true,
    use_email_as_login: true,
    enable_user_pwd_choice: true,
  });

  await page.goto('/register', { waitUntil: 'networkidle' });
  await expect(page.getByLabel('Username')).toHaveCount(0);
  await expect(page.getByText('This will be your login name.')).toBeVisible();

  await fillFullName(page);
  await page.getByLabel('Email').fill('jane@example.org');
  await page.getByLabel('Password', { exact: true }).fill('longenough1');
  await page.getByLabel('Confirm password').fill('different1');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Passwords do not match.')).toBeVisible();

  await page.getByLabel('Confirm password').fill('longenough1');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('You can now sign in')).toBeVisible();

  await page.getByRole('link', { name: 'Sign in' }).click();
  await page.getByLabel('username').fill('jane@example.org');
  await page.getByLabel('password').fill('longenough1');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect
    .poll(async () =>
      (await page.context().cookies()).some(
        ({ name }) => name === 'aurora_auth',
      ),
    )
    .toBe(true);
});

test.describe('Without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('As a visitor I can register', async ({ page, request }) => {
    await setSecurity(request, { enable_self_reg: true });

    await page.goto('/register');
    await page.getByLabel('Full name').fill('Jane Doe');
    await page.getByLabel('Username').fill('jane');
    await page.getByLabel('Email').fill('jane@example.org');
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(
      page.getByRole('heading', { name: 'Your account has been created' }),
    ).toBeVisible();
  });
});
