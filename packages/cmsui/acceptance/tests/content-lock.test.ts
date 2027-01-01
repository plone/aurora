import type { Browser, Page } from '@playwright/test';
import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import { createContent } from '../../../tooling/playwright/content';
import { waitForPlateEditorReady } from '../../../tooling/playwright/plate';

const API_PATH =
  process.env.API_PATH ||
  `http://${process.env.BACKEND_HOST || '127.0.0.1'}:55001/plone`;
const admin = `Basic ${Buffer.from('admin:secret').toString('base64')}`;
const jane = { username: 'jane', password: 'a-long-password-9' };

const api = (page: Page, method: string, path: string, data?: unknown) =>
  page.request.fetch(`${API_PATH}${path}`, {
    method,
    headers: { Accept: 'application/json', Authorization: admin },
    data,
  });

const getLock = async (page: Page, id: string) =>
  (await api(page, 'GET', `/${id}/@lock`)).json();

const titleField = (page: Page) =>
  page.getByRole('textbox', { name: 'Title', exact: true });

async function openEditor(page: Page, id: string) {
  await page.goto(`/@@edit/${id}`);
  await waitForPlateEditorReady(page);
  await page.getByRole('tab', { name: 'Metadata' }).click();
}

/** A page of another editor, Jane, in a browser of her own. */
async function openAsJane(browser: Browser, baseURL?: string) {
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  await login(page, jane);
  return page;
}

test.beforeEach(async ({ page }) => {
  await login(page);
  await createContent(page, {
    contentType: 'Document',
    contentId: 'my-page',
    contentTitle: 'My page',
  });
  const response = await api(page, 'POST', '/@users', {
    ...jane,
    fullname: 'Jane Doe',
    email: 'jane@example.com',
    roles: ['Manager'],
  });
  expect(response.ok()).toBe(true);
});

test('locks the item while it is edited, and saves it', async ({ page }) => {
  await openEditor(page, 'my-page');
  await expect
    .poll(() => getLock(page, 'my-page'))
    .toMatchObject({ locked: true, creator: 'admin' });

  await titleField(page).fill('Changed');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page).toHaveURL(/\/my-page$/);
  await expect(page.locator('h1', { hasText: 'Changed' })).toBeVisible();
  await expect
    .poll(() => getLock(page, 'my-page'))
    .toMatchObject({ locked: false });
});

test('releases the lock on cancel and when the page closes', async ({
  page,
  context,
}) => {
  await openEditor(page, 'my-page');
  await expect
    .poll(() => getLock(page, 'my-page'))
    .toMatchObject({ locked: true });
  await page.getByRole('link', { name: 'Cancel' }).click();
  await expect
    .poll(() => getLock(page, 'my-page'))
    .toMatchObject({ locked: false });

  const other = await context.newPage();
  await openEditor(other, 'my-page');
  await expect
    .poll(() => getLock(page, 'my-page'))
    .toMatchObject({ locked: true });
  await other.close({ runBeforeUnload: true });
  await expect
    .poll(() => getLock(page, 'my-page'))
    .toMatchObject({ locked: false });
});

test('tells another editor who is editing, and lets them unlock', async ({
  page,
  browser,
  baseURL,
}) => {
  await openEditor(page, 'my-page');
  await titleField(page).fill('From admin');
  await expect
    .poll(() => getLock(page, 'my-page'))
    .toMatchObject({ locked: true });

  const janesPage = await openAsJane(browser, baseURL);
  await janesPage.goto('/@@edit/my-page', { waitUntil: 'networkidle' });
  await expect(
    janesPage.getByRole('heading', { name: '“My page” is being edited' }),
  ).toBeVisible();
  await expect(janesPage.getByText(/admin is editing this item/)).toBeVisible();
  // Looking doesn't take the lock.
  expect(await getLock(page, 'my-page')).toMatchObject({ creator: 'admin' });

  await janesPage.getByRole('button', { name: 'Unlock and edit' }).click();
  await waitForPlateEditorReady(janesPage);
  await expect
    .poll(() => getLock(page, 'my-page'))
    .toMatchObject({ locked: true, creator: 'jane' });

  // The first editor can't save, and keeps the changes.
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(
    page.getByRole('alertdialog', { name: 'Could not save' }),
  ).toBeVisible();
  const notice = page.getByRole('alertdialog', {
    name: 'Jane Doe is editing this item now',
  });
  await expect(notice).toBeVisible();
  await expect(titleField(page)).toHaveValue('From admin');

  // Unlocking takes the item back.
  await notice.getByRole('button', { name: 'Unlock' }).click();
  await expect(
    page.getByRole('alertdialog', { name: 'You can save again' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page).toHaveURL(/\/my-page$/);
  await expect(page.locator('h1', { hasText: 'From admin' })).toBeVisible();
  await janesPage.context().close();
});

const focusWindow = (page: Page) =>
  page.evaluate(() => window.dispatchEvent(new Event('focus')));

test('locks the item again after logging in again', async ({ page }) => {
  await openEditor(page, 'my-page');
  await titleField(page).fill('Changed');
  await expect
    .poll(() => getLock(page, 'my-page'))
    .toMatchObject({ locked: true });

  // The session ends, and so does the lock that nobody renews.
  await page.context().clearCookies({ name: 'aurora_auth' });
  const refused = page.waitForResponse('**/@lock/my-page');
  await focusWindow(page);
  expect((await refused).status()).toBe(401);
  await api(page, 'DELETE', '/my-page/@lock', { force: true });
  await expect(page.getByRole('alertdialog')).toHaveCount(0);

  await login(page);
  await focusWindow(page);
  await expect
    .poll(() => getLock(page, 'my-page'))
    .toMatchObject({ locked: true, creator: 'admin' });
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('h1', { hasText: 'Changed' })).toBeVisible();
});

test('tells one thing at a time when both the session and the lock are lost', async ({
  page,
  browser,
  baseURL,
}) => {
  await openEditor(page, 'my-page');
  await titleField(page).fill('From admin');
  await expect
    .poll(() => getLock(page, 'my-page'))
    .toMatchObject({ locked: true });
  await page.context().clearCookies({ name: 'aurora_auth' });

  const janesPage = await openAsJane(browser, baseURL);
  await janesPage.goto('/@@edit/my-page', { waitUntil: 'networkidle' });
  await janesPage.getByRole('button', { name: 'Unlock and edit' }).click();
  await expect
    .poll(() => getLock(page, 'my-page'))
    .toMatchObject({ locked: true, creator: 'jane' });

  // First the session...
  const notices = page.getByRole('alertdialog');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(notices.getByRole('button', { name: 'Log in' })).toBeVisible();
  await expect(notices).toHaveCount(1);

  // ...and after logging in, the lock.
  await login(page);
  await focusWindow(page);
  const taken = page.getByRole('alertdialog', {
    name: 'Jane Doe is editing this item now',
  });
  await expect(taken).toBeVisible();
  await expect(titleField(page)).toHaveValue('From admin');

  await taken.getByRole('button', { name: 'Unlock' }).click();
  await expect(
    page.getByRole('alertdialog', { name: 'You can save again' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('h1', { hasText: 'From admin' })).toBeVisible();
  await janesPage.context().close();
});

test('the contents view says that an item is locked', async ({
  page,
  browser,
  baseURL,
}) => {
  for (const [id, title] of [
    ['first', 'First'],
    ['second', 'Second'],
  ]) {
    await createContent(page, {
      contentType: 'Document',
      contentId: id,
      contentTitle: title,
      path: '/my-page',
    });
  }
  await openEditor(page, 'my-page');
  await expect
    .poll(() => getLock(page, 'my-page'))
    .toMatchObject({ locked: true });

  const janesPage = await openAsJane(browser, baseURL);
  await janesPage.goto('/@@contents/my-page', { waitUntil: 'networkidle' });
  const row = janesPage.getByRole('row', { name: /First/ });
  await row.getByRole('button', { name: /actions|more/i }).click();
  await janesPage.getByRole('menuitem', { name: /bottom/i }).click();
  await expect(
    janesPage.getByRole('alertdialog', { name: 'The item is locked' }),
  ).toBeVisible();
  await janesPage.context().close();
});

test('keeps the changes of a user who has lost the access to the item', async ({
  page,
  browser,
  baseURL,
}) => {
  const janesPage = await openAsJane(browser, baseURL);
  await openEditor(janesPage, 'my-page');
  await titleField(janesPage).fill('From Jane');
  await expect
    .poll(() => getLock(page, 'my-page'))
    .toMatchObject({ locked: true, creator: 'jane' });

  const response = await api(page, 'PATCH', '/@users/jane', {
    roles: { Manager: false },
  });
  expect(response.ok()).toBe(true);
  await janesPage.getByRole('button', { name: 'Save' }).click();
  await expect(
    janesPage.getByRole('alertdialog', { name: 'Could not save' }),
  ).toBeVisible();
  await expect(titleField(janesPage)).toHaveValue('From Jane');
  await janesPage.context().close();
});
