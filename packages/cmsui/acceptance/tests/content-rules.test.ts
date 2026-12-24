import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';

type Page = Parameters<typeof test>[0]['page'];

const API = process.env.API_PATH || 'http://127.0.0.1:55001/plone';
const LIST = '/@@controlpanel/content-rules';

// The input of a switch is visually hidden: its label takes the click.
const hidden = { force: true };

/** Calls the control panel's driver. Needs a logged-in page. */
async function call<T>(page: Page, method: string, ...args: unknown[]) {
  const response = await page.request.post('/@content-rules', {
    data: { method, args },
    // As the browser does for the site's own pages.
    headers: { 'Sec-Fetch-Site': 'same-origin' },
  });
  expect(response.ok()).toBe(true);
  return (await response.json()) as T;
}

/** A rule that publishes the pages added to a place. */
async function addRule(page: Page, title: string, place: string) {
  const id = await call<string>(page, 'createRule', {
    title,
    event: 'Object added to this container',
    place,
  });
  await call(page, 'addElement', id, 'action', 'plone.actions.Workflow', {
    transition: 'publish',
  });
  await call(page, 'updateRule', id, { enabled: true });
  return id;
}

test('As an anonymous visitor, I cannot open the content rules control panel', async ({
  page,
}) => {
  await page.goto(LIST);

  await expect(page).toHaveURL(/\/login/);
});

test.describe('The content rules control panel', () => {
  let headers: Record<string, string>;

  test.beforeEach(async ({ page }) => {
    const { token } = await login(page);
    headers = {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    };
  });

  test.afterEach(async ({ page }) => {
    const rules = await call<Array<{ id: string }>>(page, 'listRules');
    for (const { id } of rules) await call(page, 'deleteRule', id);
  });

  test('As a site administrator, I can make a rule that publishes new pages', async ({
    page,
  }) => {
    test.setTimeout(30_000);
    await page.goto('/@@controlpanel');
    await page.getByRole('link', { name: 'Content Rules' }).click();
    await expect(page).toHaveURL(new RegExp(`${LIST}$`));
    await expect(page.getByText('There are no rules yet.')).toBeVisible();

    // When and where.
    await page.getByRole('button', { name: 'Add rule' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add rule' });
    await dialog.getByRole('textbox', { name: /^Name/ }).fill('Publish news');
    await dialog.getByRole('button', { name: /When/ }).click();
    await page.getByRole('option', { name: 'Content is added' }).click();
    await dialog.getByRole('combobox', { name: /^Where/ }).fill('News');
    await page.getByRole('option', { name: /^News/ }).click();
    await dialog.getByRole('button', { name: 'Create rule' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Publish news' }),
    ).toBeVisible();
    await expect(page.getByRole('status')).toContainText('Off');

    // If.
    await page.getByRole('button', { name: 'Add condition' }).click();
    await page.getByRole('menuitem', { name: /^Content type/ }).click();
    let sheet = page.getByRole('dialog', { name: 'Content type' });
    // Playwright scrolls to what it clicks, which would push the sheet out
    // again while it slides in.
    await expect(sheet).toBeInViewport({ ratio: 0.99 });
    await sheet.getByRole('combobox').click();
    await page.keyboard.type('Page');
    await page.getByRole('option', { name: 'Page', exact: true }).click();
    // The list stays open for more types, until the focus leaves it.
    await page.keyboard.press('Tab');
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await sheet.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(
      page.getByRole('region', { name: 'If', exact: true }),
    ).toContainText(/Document|Page/);

    // Then.
    await page.getByRole('button', { name: 'Add action' }).click();
    await page.getByRole('menuitem', { name: /^Transition/ }).click();
    sheet = page.getByRole('dialog', { name: /^Transition/ });
    await expect(sheet).toBeInViewport({ ratio: 0.99 });
    await sheet.getByRole('button', { name: /Transition/ }).click();
    await page.getByRole('option', { name: 'Approve // Publish' }).click();
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await sheet.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(
      page.getByRole('region', { name: 'Then', exact: true }),
    ).toContainText('publish');

    await page.getByText('Rule is on').click();
    await expect(page.getByRole('status')).toContainText(
      'This rule runs in: News.',
    );

    // The switch can be used again once the change is saved.
    await expect(
      page.getByRole('switch', { name: 'Rule is on' }),
    ).toBeEnabled();

    // Plone runs it: a new page in News is public at once.
    const response = await page.request.post(`${API}/news`, {
      headers: { ...headers, Prefer: 'return=representation' },
      data: { '@type': 'Document', title: 'Made public by a rule' },
    });
    expect(response.ok()).toBe(true);
    const content = await response.json();
    try {
      const state = await page.request.get(`${content['@id']}/@workflow`, {
        headers,
      });
      expect((await state.json()).state.id).toBe('published');
    } finally {
      await page.request.delete(content['@id'], { headers });
    }
  });

  test('The list says why a rule cannot run, and turns rules off', async ({
    page,
  }) => {
    const id = await addRule(page, 'Publish news', '/news');
    await call(page, 'createRule', {
      title: 'Unfinished',
      event: 'Object modified',
      place: '/',
    });
    await page.goto(LIST, { waitUntil: 'networkidle' });

    const row = page.getByRole('row', { name: /^Publish news/ });
    await expect(row).toContainText('Content is added');
    await expect(row).toContainText('News');
    await expect(row).not.toContainText('No actions');

    await page.getByRole('switch', { name: 'Unfinished: on' }).click(hidden);
    await expect(page.getByRole('row', { name: /^Unfinished/ })).toContainText(
      'No actions',
    );

    await page.getByRole('switch', { name: 'Publish news: on' }).click(hidden);
    await expect
      .poll(async () => (await call<any>(page, 'getRule', id)).enabled)
      .toBe(false);
    // The rest of the rule is still as it was.
    expect(await call(page, 'getRule', id)).toMatchObject({
      title: 'Publish news',
      actions: [{}],
    });
  });

  test('A folder shows its rules, and the ones from above', async ({
    page,
  }) => {
    await addRule(page, 'Publish news', '/news');
    const above = await addRule(page, 'Publish everything', '/');
    await call(page, 'updateAssignment', above, '/', { subfolders: true });
    await page.goto('/@@rules/news', { waitUntil: 'networkidle' });

    await expect(
      page.getByRole('heading', { level: 1, name: 'Rules in News' }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'From Whole site' }),
    ).toBeVisible();

    // Pausing it here leaves the rule itself on.
    await page
      .getByRole('switch', { name: 'Publish news: active here' })
      .click(hidden);
    await page.getByRole('link', { name: 'Publish news' }).click();
    await expect(page.getByRole('status')).toContainText('Paused');
  });

  test('I can change the order of the rules of a folder', async ({ page }) => {
    await addRule(page, 'First', '/news');
    await addRule(page, 'Second', '/news');
    await page.goto('/@@rules/news', { waitUntil: 'networkidle' });
    const links = page.getByRole('listitem').getByRole('link');
    await expect(links).toHaveText(['First', 'Second']);

    await page.getByRole('button', { name: 'Move Second up' }).click();
    await expect(links).toHaveText(['Second', 'First']);
    // The focus stays with the rule, for the keyboard.
    await expect(
      page.getByRole('button', { name: 'Move Second down' }),
    ).toBeFocused();

    await page.reload({ waitUntil: 'networkidle' });
    await expect(links).toHaveText(['Second', 'First']);
  });

  test('On a phone, the list shows the switch and the menu of each rule', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await addRule(page, 'Publish news', '/news');
    await page.goto(LIST, { waitUntil: 'networkidle' });

    const row = page.getByRole('row', { name: 'Publish news' });
    await expect(row).toContainText('News');
    await expect(
      row.getByRole('button', { name: 'Actions for Publish news' }),
    ).toBeInViewport({ ratio: 1 });
    const toggle = row.getByRole('switch');
    await expect(toggle).toBeChecked();
    // Clicks where the switch is, without scrolling to it.
    const box = (await row.locator('label').boundingBox())!;
    expect(box.x + box.width).toBeLessThan(390);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(toggle).not.toBeChecked();
  });

  test('A deleted rule is gone', async ({ page }) => {
    const id = await addRule(page, 'Publish news', '/news');
    await page.goto(`${LIST}/${id}`, { waitUntil: 'networkidle' });

    await page.getByRole('button', { name: 'Delete rule' }).click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Delete rule' })
      .click();

    await expect(page).toHaveURL(new RegExp(`${LIST}$`));
    await expect(page.getByText('There are no rules yet.')).toBeVisible();
  });
});
