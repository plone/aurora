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

const api = async (
  page: Page,
  method: string,
  path: string,
  data?: unknown,
) => {
  const response = await page.request.fetch(`${API_PATH}${path}`, {
    method,
    headers: { Accept: 'application/json', Authorization: admin },
    data,
  });
  expect(response.ok()).toBe(true);
  return response;
};

const getItem = async (page: Page) =>
  (await api(page, 'GET', '/my-page')).json();

const field = (page: Page, name: string) =>
  page.getByRole('textbox', { name, exact: true });

const save = (page: Page) =>
  page.getByRole('button', { name: 'Save', exact: true }).click();

// Not the one of the edit view, `/@@edit/my-page`.
const savedURL = /:\d+\/my-page$/;

const warning = (page: Page) =>
  page.getByRole('dialog', {
    name: 'The item was changed after you opened it',
  });

async function openEditor(page: Page) {
  await page.goto('/@@edit/my-page');
  await waitForPlateEditorReady(page);
  await page.getByRole('tab', { name: 'Metadata' }).click();
}

/** Jane unlocks the item, changes a field, saves it and leaves. */
async function editAsJane(
  page: Page,
  { browser, baseURL }: { browser: Browser; baseURL?: string },
  name: string,
  value: string,
) {
  const context = await browser.newContext({ baseURL });
  const janesPage = await context.newPage();
  await login(janesPage, jane);
  await janesPage.goto('/@@edit/my-page', { waitUntil: 'networkidle' });
  await janesPage.getByRole('button', { name: 'Unlock and edit' }).click();
  await waitForPlateEditorReady(janesPage);
  await janesPage.getByRole('tab', { name: 'Metadata' }).click();
  await field(janesPage, name).fill(value);
  await save(janesPage);
  await expect(janesPage).toHaveURL(savedURL);
  await expect
    .poll(async () => (await getItem(page)).lock)
    .toMatchObject({ locked: false });
  await context.close();
}

// Two editors take turns.
test.slow();

test.beforeEach(async ({ page }) => {
  await login(page);
  await createContent(page, {
    contentType: 'Document',
    contentId: 'my-page',
    contentTitle: 'My page',
  });
  await api(page, 'POST', '/@users', {
    ...jane,
    fullname: 'Jane Doe',
    email: 'jane@example.com',
    roles: ['Manager'],
  });
});

test('warns before replacing what someone else has saved', async ({
  page,
  browser,
  baseURL,
  context,
}) => {
  // Plone's dates have no fractions of a second.
  await page.waitForTimeout(1500);
  await openEditor(page);
  await field(page, 'Title').fill('From admin');
  await expect
    .poll(async () => (await getItem(page)).lock)
    .toMatchObject({ locked: true });
  await editAsJane(page, { browser, baseURL }, 'Title', 'From Jane');

  await save(page);
  await expect(warning(page)).toBeVisible();
  await expect(warning(page)).toContainText('Jane Doe last saved it on');
  await expect(field(page, 'Title')).toHaveValue('From admin');
  expect((await getItem(page)).title).toBe('From Jane');

  // The changes open in a new tab, and the dialog stays.
  const newTab = context.waitForEvent('page');
  await warning(page).getByRole('link', { name: 'See the changes' }).click();
  const changes = await newTab;
  await expect(
    changes.getByText('From Jane', { exact: true }).first(),
  ).toBeVisible();
  await changes.close();

  // Going on with the form saves nothing, and saving asks again.
  await warning(page).getByRole('button', { name: 'Keep editing' }).click();
  await expect(warning(page)).toHaveCount(0);
  await expect(field(page, 'Title')).toHaveValue('From admin');
  await save(page);
  await expect(warning(page)).toBeVisible();
  expect((await getItem(page)).title).toBe('From Jane');

  await warning(page).getByRole('button', { name: 'Save anyway' }).click();
  await expect(page).toHaveURL(savedURL);
  expect((await getItem(page)).title).toBe('From admin');
  await expect(warning(page)).toHaveCount(0);
});

test('saves without a warning when nothing of someone else is replaced', async ({
  page,
  browser,
  baseURL,
}) => {
  await openEditor(page);
  await field(page, 'Title').fill('From admin');
  await expect
    .poll(async () => (await getItem(page)).lock)
    .toMatchObject({ locked: true });
  await api(page, 'POST', '/my-page/@workflow/publish');
  await createContent(page, {
    contentType: 'Document',
    contentId: 'child',
    contentTitle: 'Child',
    path: '/my-page',
  });
  await editAsJane(page, { browser, baseURL }, 'Summary', 'By Jane');

  await save(page);
  await expect(page).toHaveURL(savedURL);
  expect(await getItem(page)).toMatchObject({
    title: 'From admin',
    description: 'By Jane',
  });

  // The user's own save isn't someone else's change.
  await openEditor(page);
  await field(page, 'Title').fill('Again');
  await save(page);
  await expect(page).toHaveURL(savedURL);
  expect((await getItem(page)).title).toBe('Again');
});

test('warns about a save in another tab, without locking', async ({
  page,
  context,
}) => {
  await api(page, 'PATCH', '/@controlpanels/editing', {
    lock_on_ttw_edit: false,
  });
  await page.waitForTimeout(1500);
  await openEditor(page);
  await field(page, 'Title').fill('First tab');

  const other = await context.newPage();
  await openEditor(other);
  await field(other, 'Title').fill('Second tab');
  await save(other);
  await expect(other).toHaveURL(savedURL);
  await other.close();

  await save(page);
  await expect(warning(page)).toBeVisible();
  expect((await getItem(page)).title).toBe('Second tab');
});
