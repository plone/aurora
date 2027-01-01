import type { Page } from '@playwright/test';
import { expect, test } from '../../../tooling/playwright/test';
import { login, openSession } from '../../../tooling/playwright/login';
import { createContent } from '../../../tooling/playwright/content';
import { waitForPlateEditorReady } from '../../../tooling/playwright/plate';

const authCookie = async (page: Page) =>
  (await page.context().cookies()).find(({ name }) => name === 'aurora_auth');

/** The backend doesn't accept it, but it hasn't expired. */
const REFUSED_TOKEN = `${btoa('{"alg":"HS256"}')}.${btoa(
  '{"sub":"admin","exp":4102444800}',
)}.x`.replaceAll('=', '');

const titleField = (page: Page) =>
  page.getByRole('textbox', { name: 'Title', exact: true });

/** Opens the Metadata view of a new page, and changes its title. */
async function changeTitle(page: Page, id: string, transition?: 'publish') {
  await login(page);
  await createContent(page, {
    contentType: 'Document',
    contentId: id,
    contentTitle: 'Before',
    transition,
  });
  await page.goto(`/@@edit/${id}`);
  await waitForPlateEditorReady(page);
  await page.getByRole('tab', { name: 'Metadata' }).click();
  await titleField(page).fill('After');
}

test('renews the session while a page stays open', async ({ page }) => {
  await page.clock.install();
  await login(page);
  const before = await authCookie(page);
  // The timer starts with the page's scripts.
  await page.goto('/', { waitUntil: 'networkidle' });

  const renewal = page.waitForResponse('**/@login-renew');
  // The token lasts 12 hours, and is renewed at half of them.
  await page.clock.fastForward('06:00:10');
  const response = await renewal;
  expect(response.status()).toBe(200);
  // Only the cookie has the token, which scripts can't read.
  expect(Object.keys(await response.json())).toEqual([
    'expiresIn',
    'expiresAt',
  ]);

  const after = await authCookie(page);
  expect(after?.value).not.toBe(before?.value);
  expect(after).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/' });
  expect(after!.expires * 1000).toBeGreaterThan(Date.now() + 11 * 3600_000);

  // The backend accepts the new token.
  await page.goto('/@@edit');
  await expect(page).toHaveURL(/@@edit/);
});

// The middleware answers differently when anonymous visitors can't see it.
for (const transition of [undefined, 'publish'] as const) {
  test(`keeps the changes to a ${
    transition ? 'published' : 'private'
  } page when the session is over`, async ({ page }) => {
    const id = `session-${transition ?? 'private'}`;
    await changeTitle(page, id, transition);
    await page.context().clearCookies({ name: 'aurora_auth' });

    await page.getByRole('button', { name: 'Save' }).click();
    const notice = page.getByRole('alertdialog', { name: 'Could not save' });
    await expect(notice).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/@@edit/${id}`));
    await expect(titleField(page)).toHaveValue('After');

    // Logging in opens another tab.
    const popup = page.context().waitForEvent('page');
    await notice.getByRole('button', { name: 'Log in' }).click();
    const loginPage = await popup;
    // Hydration would empty the fields.
    await loginPage.waitForLoadState('networkidle');
    await loginPage.getByLabel('username').fill('admin');
    await loginPage.getByLabel('password').fill('secret');
    await loginPage.getByRole('button', { name: /sign in/i }).click();
    await expect.poll(() => authCookie(page)).toBeTruthy();
    await loginPage.close();

    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page).toHaveURL(new RegExp(`/${id}$`));
    await expect(page.locator('h1', { hasText: 'After' })).toBeVisible();
  });
}

test('says that the session is over, without leaving the editor', async ({
  page,
}) => {
  await page.clock.install();
  await changeTitle(page, 'session-notice');
  await page.context().clearCookies({ name: 'aurora_auth' });

  await page.clock.fastForward('06:00:10');
  // The second try, in case another tab was renewing the session.
  await page.clock.fastForward('00:03');
  const notice = page.getByRole('alertdialog', {
    name: 'Your session has ended',
  });
  await expect(notice).toBeVisible();
  await expect(titleField(page)).toHaveValue('After');

  // After logging in again, the notice goes when the page gets the focus.
  await login(page);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(notice).toBeHidden();
});

/** Lets the server answer a request, and holds the answer until `release`. */
async function holdResponse(page: Page, url: string | RegExp) {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  let answered = () => {};
  const isAnswered = new Promise<void>((resolve) => (answered = resolve));
  await page.route(url, async (route) => {
    const response = await route.fetch();
    answered();
    await released;
    await route.fulfill({ response });
  });
  return { isAnswered, release };
}

const expectLoggedIn = async (page: Page, isLoggedIn: boolean) => {
  await page.goto('/@@edit');
  await expect(page).toHaveURL(isLoggedIn ? /@@edit/ : /login/);
};

test('stays logged out when a renewal arrives late', async ({ page }) => {
  await page.clock.install();
  await login(page);
  await page.goto('/', { waitUntil: 'networkidle' });
  const renewal = await holdResponse(page, '**/@login-renew');
  const arrived = page.waitForResponse('**/@login-renew');
  await page.clock.fastForward('06:00:10');
  await renewal.isAnswered;

  const otherTab = await page.context().newPage();
  await otherTab.goto('/logout');
  renewal.release();
  await (await arrived).finished();
  await expectLoggedIn(otherTab, false);

  // A new login counts.
  await login(otherTab);
  await expectLoggedIn(otherTab, true);
});

test('keeps a new session when the answer to the old token arrives late', async ({
  page,
}) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await openSession(page, REFUSED_TOKEN);

  const read = await holdResponse(page, /\?late/);
  const arrived = page.evaluate(() =>
    fetch('/?late').then((response) => response.status),
  );
  await read.isAnswered;
  await login(page);
  read.release();
  expect(await arrived).toBe(200);
  await expectLoggedIn(page, true);
});

// A public view that needs a login, and a page that visitors can't see.
for (const path of ['/@@edit', '/private-page']) {
  test(`asks a user whose token is refused to log in for ${path}`, async ({
    page,
  }) => {
    await createContent(page, {
      contentType: 'Document',
      contentId: 'private-page',
      contentTitle: 'Private page',
    });
    await openSession(page, REFUSED_TOKEN);
    await page.goto(path);
    await expect(page).toHaveURL(/\/login/);

    await page.waitForLoadState('networkidle');
    await page.getByLabel('username').fill('admin');
    await page.getByLabel('password').fill('secret');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).not.toHaveURL(/\/login/);
    await expectLoggedIn(page, true);
  });
}

for (const transition of [undefined, 'publish'] as const) {
  test(`keeps the changes to a ${
    transition ? 'published' : 'private'
  } page when the token is refused`, async ({ page }) => {
    const id = `refused-${transition ?? 'private'}`;
    await changeTitle(page, id, transition);
    await openSession(page, REFUSED_TOKEN);

    await page.getByRole('button', { name: 'Save' }).click();
    const notice = page.getByRole('alertdialog', { name: 'Could not save' });
    await expect(notice.getByRole('button', { name: 'Log in' })).toBeVisible();
    await expect(titleField(page)).toHaveValue('After');

    await login(page);
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('h1', { hasText: 'After' })).toBeVisible();
  });
}
