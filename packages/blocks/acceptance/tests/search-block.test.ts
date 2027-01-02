import { expect, test } from '../../../tooling/playwright/test';
import { accessibilityProblems } from '../../../tooling/playwright/accessibility';
import {
  createContent,
  setWorkflowSeven,
} from '../../../tooling/playwright/content';
import { login } from '../../../tooling/playwright/login';
import { waitForPlateEditorReady } from '../../../tooling/playwright/plate';
import type { APIRequestContext, Browser, Page } from '@playwright/test';

// The search block, in pages as Volto saves them: with its data and its
// addresses.

const API =
  process.env.API_PATH ||
  `http://${process.env.BACKEND_HOST || '127.0.0.1'}:55001/${process.env.SITE_ID || 'plone'}`;
const AUTH = `Basic ${Buffer.from('admin:secret').toString('base64')}`;
const op = (name: string) => `plone.app.querystring.operation.${name}`;

const ITEMS = [
  ['Annual report', 'News Item', ['Finance'], '2026-11-20'],
  ['Cycle paths', 'News Item', ['Mobility', 'Climate'], '2026-09-04'],
  ['Budget at a glance', 'Document', ['Finance'], '2026-03-12'],
  ['Heat in the city', 'Event', ['Climate'], '2025-07-30'],
] as const;

const volto = {
  '@type': 'search',
  headline: 'Publications',
  query: {
    query: [
      { i: 'path', o: op('string.absolutePath'), v: '/library' },
      {
        i: 'portal_type',
        o: op('selection.any'),
        v: ['News Item', 'Document'],
      },
    ],
    sort_on: 'effective',
    sort_order: 'descending',
    b_size: '2',
  },
  facets: [
    {
      '@id': '1',
      title: 'Type',
      field: { label: 'Type', value: 'portal_type' },
      type: 'checkboxFacet',
      multiple: true,
    },
    {
      '@id': '2',
      title: 'Topic',
      field: 'Subject',
      type: 'checkboxFacet',
      multiple: true,
    },
    {
      '@id': '3',
      title: 'Published',
      field: 'effective',
      type: 'daterangeFacet',
      advanced: true,
    },
  ],
  showSortOn: true,
  sortOnOptions: ['sortable_title'],
};

async function createSearchPage(
  page: Page,
  id: string,
  ...blocks: Array<Record<string, unknown>>
) {
  const ids = blocks.map((_, index) => `search-${index + 1}`);
  await createContent(page, {
    contentType: 'Document',
    contentId: id,
    contentTitle: 'Search',
    transition: 'publish',
    bodyModifier: (body) => ({
      ...body,
      blocks: {
        title: { '@type': 'title' },
        ...Object.fromEntries(
          blocks.map((block, index) => [ids[index], { ...volto, ...block }]),
        ),
      },
      blocks_layout: { items: ['title', ...ids] },
    }),
  });
}

async function createLibrary(page: Page) {
  await createContent(page, {
    contentType: 'Document',
    contentId: 'library',
    contentTitle: 'Library',
  });
  for (const [title, contentType, subjects, effective] of ITEMS) {
    const contentId = title.toLowerCase().replaceAll(' ', '-');
    await createContent(page, {
      contentType,
      contentId,
      contentTitle: title,
      path: 'library',
      bodyModifier: (body) => ({ ...body, subjects }),
    });
    await setWorkflowSeven(page, {
      path: `library/${contentId}`,
      review_state: 'publish',
      effective: `${effective}T12:00:00`,
      expires: '2099-01-01T00:00:00',
    });
  }
}

const titles = (page: Page) => page.locator('.block-listing__title a');
const search = (page: Page) => new URL(page.url()).search;

const findSearchBlock = (value: unknown): Record<string, any> | undefined => {
  if (!value || typeof value !== 'object') return undefined;
  if ((value as any)['@type'] === 'search') return value as any;
  return Object.values(value)
    .map(findSearchBlock)
    .find((found) => !!found);
};

async function getSavedBlock(request: APIRequestContext, path: string) {
  const response = await request.get(`${API}${path}`, {
    headers: { Accept: 'application/json', Authorization: AUTH },
  });
  return findSearchBlock((await response.json()).blocks);
}

async function withoutJavaScript(
  browser: Browser,
  check: (page: Page) => Promise<void>,
) {
  const context = await browser.newContext({ javaScriptEnabled: false });
  await check(await context.newPage());
  await context.close();
}

test.beforeEach(async ({ page }) => {
  await createLibrary(page);
});

test('a search block filters, sorts and pages with the address', async ({
  page,
}) => {
  await createSearchPage(page, 'publications', {});
  await page.goto('/publications');
  const status = page.locator('.block-search__status');

  await expect(titles(page)).toHaveText(['Annual report', 'Cycle paths']);
  await expect(status).toHaveText('3 results');

  // The topics of the content the visitor can find, in alphabetical order.
  const topic = page.getByRole('group', { name: 'Topic' });
  await expect(topic.getByRole('checkbox')).toHaveCount(3);

  // The second page, and a filter that starts again from the first one.
  await page.getByRole('link', { name: 'Page 2' }).click();
  await expect(titles(page)).toHaveText(['Budget at a glance']);
  const finance = page.getByRole('checkbox', { name: 'Finance' });
  await finance.check();
  await expect(status).toHaveText('2 results');
  await expect(finance).toBeFocused();
  expect(search(page)).toBe('?Subject=Finance');

  // Another filter narrows it, and the order stays.
  await page.getByLabel('Sort by').selectOption({ label: 'Title, Z to A' });
  await expect(page).toHaveURL(/sort=-sortable_title/);
  await expect(titles(page)).toHaveText([
    'Budget at a glance',
    'Annual report',
  ]);
  await page.getByRole('checkbox', { name: 'News Item' }).check();
  await expect(titles(page)).toHaveText(['Annual report']);

  // "Back" goes one choice back, in the results and in the fields.
  await page.goBack();
  await expect(status).toHaveText('2 results');
  await expect(
    page.getByRole('checkbox', { name: 'News Item' }),
  ).not.toBeChecked();
  await expect(finance).toBeChecked();

  // Removing the filter moves the focus, as its link is gone.
  await page
    .getByRole('link', { name: 'Remove the filter Topic: Finance' })
    .click();
  await expect(status).toHaveText('3 results');
  await expect(status).toBeFocused();
  await expect(finance).not.toBeChecked();

  expect(await accessibilityProblems(page)).toEqual([]);
});

test('a search block searches by text, and says what it found', async ({
  page,
}) => {
  await createSearchPage(page, 'publications', {});
  await page.goto('/publications');
  const field = page
    .getByRole('searchbox', { name: 'Search', exact: true })
    .and(page.locator('.block-search__field input'));

  // A word that the catalog would take as an operator, and an open quote.
  await field.fill('"annual and');
  await field.press('Enter');
  await expect(titles(page)).toHaveText(['Annual report']);
  await expect(page.getByLabel('Sort by')).toHaveValue('');
  await expect(
    page.getByRole('option', { name: 'Most relevant' }),
  ).toBeAttached();

  await field.fill('regatta');
  await field.press('Enter');
  await expect(page.getByText('No results for “regatta”')).toBeVisible();

  // The content that isn't in the query of the block.
  await field.fill('heat');
  await field.press('Enter');
  await expect(page.getByText('No results for “heat”')).toBeVisible();
  await page.goto('/publications?portal_type=Event&review_state=published');
  await expect(
    page.getByRole('link', { name: 'Remove the filter Type: Event' }),
  ).toBeVisible();
  await expect(titles(page)).toHaveCount(0);
});

test('a search block filters with one end of a range of dates', async ({
  page,
}) => {
  await createSearchPage(page, 'publications', {});
  await page.goto('/publications');
  await page.getByText('More filters').click();
  const from = page.getByLabel('From');
  await from.fill('2026-09-01');
  await from.blur();
  await expect(page).toHaveURL(/\?effective\.from=2026-09-01$/);
  await expect(titles(page)).toHaveText(['Annual report', 'Cycle paths']);

  await page.getByLabel('To', { exact: true }).fill('2026-09-04');
  await page.getByLabel('To', { exact: true }).blur();
  await expect(titles(page)).toHaveText(['Cycle paths']);
});

test('a search block opens its filters in a panel on a phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await createSearchPage(page, 'publications', {});
  await page.goto('/publications');
  await expect(page.getByRole('checkbox', { name: 'Finance' })).toBeHidden();

  const opener = page.getByRole('button', { name: 'Filters' });
  const panel = page.getByRole('dialog', { name: 'Filters' });
  // The button needs the page to be interactive.
  await expect(async () => {
    await opener.click();
    await expect(panel).toBeVisible({ timeout: 500 });
  }).toPass();
  await panel.getByRole('checkbox', { name: 'Finance' }).check();
  expect(await accessibilityProblems(page)).toEqual([]);
  await panel.getByRole('button', { name: 'Show 2 results' }).click();
  await expect(panel).toBeHidden();
  await expect(titles(page)).toHaveText([
    'Annual report',
    'Budget at a glance',
  ]);
  await expect(page.getByRole('button', { name: 'Filters (1)' })).toBeFocused();
});

test('a search block with its filters at the top has a menu for each', async ({
  page,
}) => {
  await createSearchPage(page, 'publications', { variation: 'facetsTopSide' });
  await page.goto('/publications');

  const menu = page.locator('.block-search__menu-button', { hasText: 'Topic' });
  await menu.click();
  await page.getByRole('checkbox', { name: 'Climate' }).check();
  await expect(titles(page)).toHaveText(['Cycle paths']);
  await expect(menu).toHaveText('Topic (1)');
  // The menu stays open for another choice, and closes with the keyboard.
  await expect(page.getByRole('checkbox', { name: 'Climate' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('checkbox', { name: 'Climate' })).toBeHidden();
  await expect(menu).toBeFocused();
});

test('a search block works without JavaScript', async ({ page, browser }) => {
  await createSearchPage(page, 'publications', {});

  await withoutJavaScript(browser, async (plain) => {
    await plain.goto('/publications');
    await expect(titles(plain)).toHaveText(['Annual report', 'Cycle paths']);
    await plain.getByRole('checkbox', { name: 'Finance' }).check();
    await plain.getByRole('button', { name: 'Apply filters' }).click();
    await expect(titles(plain)).toHaveText([
      'Annual report',
      'Budget at a glance',
    ]);
    await plain
      .getByRole('link', { name: 'Remove the filter Topic: Finance' })
      .click();
    await expect(titles(plain)).toHaveText(['Annual report', 'Cycle paths']);
  });
});

test('a search block understands the addresses of Volto', async ({ page }) => {
  await createSearchPage(page, 'publications', {});
  const query = JSON.stringify([
    { i: 'Subject', o: 'paqo.selection.any', v: ['Finance'] },
    { i: 'path', o: 'paqo.string.absolutePath', v: '/' },
  ]);
  await page.goto(
    `/publications?query=${encodeURIComponent(query)}&sort_on=sortable_title&sort_order=ascending`,
  );
  await expect(titles(page)).toHaveText([
    'Annual report',
    'Budget at a glance',
  ]);
  await expect(page.getByLabel('Sort by')).toHaveValue('sortable_title');

  await page.getByRole('checkbox', { name: 'News Item' }).check();
  await expect(titles(page)).toHaveText(['Annual report']);
  const params = new URLSearchParams(search(page));
  expect([...params]).toEqual([
    ['portal_type', 'News Item'],
    ['Subject', 'Finance'],
    ['sort', 'sortable_title'],
  ]);
});

test('each search block of a page has its own filters', async ({ page }) => {
  await createSearchPage(
    page,
    'publications',
    { headline: 'First' },
    { headline: 'Second' },
  );
  await page.goto('/publications');
  const block = (name: string) =>
    page.locator('.block-search__container', {
      has: page.getByRole('heading', { name }),
    });

  await block('Second').getByRole('checkbox', { name: 'Climate' }).check();
  await expect(titles(page)).toHaveText([
    'Annual report',
    'Cycle paths',
    'Cycle paths',
  ]);
  await block('First').getByRole('checkbox', { name: 'Finance' }).check();
  await expect(titles(page)).toHaveText([
    'Annual report',
    'Budget at a glance',
    'Cycle paths',
  ]);
});

test('a visitor switches between the views of the results', async ({
  page,
  browser,
}) => {
  await createSearchPage(page, 'publications', {
    // The site doesn't have the last one.
    availableViews: ['default', 'summary', 'cards'],
  });
  await page.goto('/publications?Subject=Finance');
  await page.getByRole('checkbox', { name: 'Mobility' }).check();
  await page.waitForURL(/Mobility/);
  await page.getByRole('link', { name: 'Page 2' }).click();
  await page.waitForURL(/page=2/);
  const views = page.getByRole('group', { name: 'Show results as' });
  await expect(views.getByRole('link')).toHaveText(['List', 'With images']);
  const items = page.locator('.block-listing__item');
  await expect(items).toHaveCount(1);

  const other = views.getByRole('link', { name: 'With images' });
  await other.focus();
  await page.keyboard.press('Enter');
  await page.waitForURL(/view=summary/);
  await expect(items).toHaveAttribute('data-variation', 'summary');
  await expect(other).toHaveAttribute('aria-current', 'true');
  await expect(other).toBeFocused();
  expect([...new URLSearchParams(search(page))]).toEqual([
    ['Subject', 'Finance'],
    ['Subject', 'Mobility'],
    ['view', 'summary'],
    ['page', '2'],
  ]);
  expect(await accessibilityProblems(page)).toEqual([]);

  // Another search and another page stay in the view.
  await page.getByRole('checkbox', { name: 'Mobility' }).uncheck();
  await page.waitForURL((url) => !url.search.includes('Mobility'));
  await expect(items.first()).toHaveAttribute('data-variation', 'summary');
  await page.goBack();
  await page.goBack();
  await expect(items.first()).not.toHaveAttribute('data-variation', 'summary');

  // It fits on a phone.
  await page.setViewportSize({ width: 320, height: 700 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);

  // A view that the block doesn't offer is ignored.
  await page.goto('/publications?view=cards');
  await expect(views.getByRole('link', { name: 'List' })).toHaveAttribute(
    'aria-current',
    'true',
  );

  // Without JavaScript, the views are links, and a search keeps the view.
  const context = await browser.newContext({ javaScriptEnabled: false });
  const plain = await context.newPage();
  await plain.goto(page.url().split('?')[0]);
  await plain.getByRole('link', { name: 'With images' }).click();
  await plain.getByRole('searchbox').first().fill('report');
  await plain.getByRole('searchbox').first().press('Enter');
  await expect(plain).toHaveURL(
    /SearchableText=report.*view=summary|view=summary.*SearchableText=report/,
  );
  await expect(plain.locator('.block-listing__item').first()).toHaveAttribute(
    'data-variation',
    'summary',
  );
  await context.close();
});

test('the editor keeps the settings of a search block of Volto', async ({
  page,
}) => {
  await createSearchPage(page, 'publications', {
    availableViews: ['summary', 'cards'],
  });
  await login(page);
  await page.goto('/@@edit/publications');
  await waitForPlateEditorReady(page);

  // The preview has the results, and the titles of the filters.
  const editor = page.locator('[data-slate-editor]').first();
  await expect(editor.getByText('Cycle paths')).toBeVisible();
  await expect(editor.getByText('Topic')).toBeVisible();

  await editor.getByText('Publications').click();
  const headline = page.getByRole('textbox', { name: 'Headline' });
  await headline.fill('Our publications');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.waitForURL(/\/\/[^/]+\/publications$/);
  await expect(
    page.getByRole('heading', { name: 'Our publications' }),
  ).toBeVisible();

  const block = await getSavedBlock(page.request, '/publications');
  expect(block).toMatchObject({
    headline: 'Our publications',
    querystring: volto.query,
    availableViews: ['summary', 'cards'],
    sortOnOptions: ['sortable_title'],
    facets: [
      { title: 'Type', field: 'portal_type', multiple: true },
      { title: 'Topic', field: 'Subject' },
      { title: 'Published', field: 'effective', visibility: 'advanced' },
    ],
  });
  // What the server fills in isn't saved.
  for (const key of ['items', 'pagination', 'search', 'query']) {
    expect(block).not.toHaveProperty(key);
  }
});

test('an editor sets up the filters, the order and the results', async ({
  page,
}) => {
  test.slow();
  await createSearchPage(page, 'publications', { facets: [] });
  await login(page);
  await page.goto('/@@edit/publications');
  await waitForPlateEditorReady(page);
  const editor = page.locator('[data-slate-editor]').first();
  await editor.getByText('Publications').click();

  const filters = page.getByRole('group', { name: 'Filters for visitors' });
  await filters.getByRole('button', { name: 'Type', exact: true }).click();
  const rows = filters.getByRole('row');
  await expect(rows).toHaveText([/Type.*Checkboxes, several/]);

  // A new filter says what it needs, and the preview shows it at once.
  await filters.getByRole('button', { name: 'Add filter' }).click();
  await filters.getByRole('combobox', { name: 'Filter by' }).fill('Tag');
  await page.getByRole('option', { name: 'Tag', exact: true }).click();
  await filters.getByRole('textbox', { name: 'Label' }).fill('Topic');
  await expect(editor.getByText('Topic')).toBeVisible();
  await expect(editor.getByText('Climate')).toBeVisible();
  await filters.getByRole('radio', { name: 'Dropdown' }).click();
  expect(
    await accessibilityProblems(page, '[role="group"]:has([role="grid"])'),
  ).toEqual([]);
  await filters.getByRole('button', { name: 'Done' }).click();
  await expect(rows).toHaveText([/^Type/, /^Topic.*Dropdown, one/]);

  // The handle of a row also works with the keyboard.
  await filters.getByRole('button', { name: /^Drag Topic/ }).focus();
  await page.keyboard.press('Enter');
  const first = filters.getByRole('button', { name: 'Insert before Type' });
  await expect(async () => {
    await page.keyboard.press('ArrowUp');
    await expect(first).toBeFocused({ timeout: 200 });
  }).toPass();
  await page.keyboard.press('Enter');
  await expect(rows).toHaveText([/^Topic/, /^Type/]);

  await page.getByRole('button', { name: /Starts sorted by/ }).click();
  await page
    .getByRole('listbox')
    .getByRole('option', { name: 'Title, A to Z' })
    .click();
  await page
    .getByRole('combobox', { name: 'Visitors can switch to' })
    .fill('im');
  await page.getByRole('option', { name: 'With images' }).click();
  await expect(editor.getByText('With images')).toBeVisible();
  await page.getByRole('spinbutton', { name: 'Per page' }).fill('1');
  await expect(
    editor.getByRole('heading', { name: 'Annual report' }),
  ).toBeVisible();
  await expect(editor.getByText('Cycle paths')).toBeHidden();

  await page.getByRole('button', { name: 'Save' }).click();
  await page.waitForURL(/\/\/[^/]+\/publications$/);
  await expect(titles(page)).toHaveText(['Annual report']);
  const block = await getSavedBlock(page.request, '/publications');
  expect(block).toMatchObject({
    facets: [
      { field: 'Subject', title: 'Topic', type: 'selectFacet' },
      { field: 'portal_type', type: 'checkboxFacet', multiple: true },
    ],
    availableViews: ['summary'],
    querystring: {
      query: volto.query.query,
      sort_on: 'sortable_title',
      sort_order: 'ascending',
      b_size: 1,
    },
  });

  // The visitor filters with them.
  await page.getByLabel('Topic').selectOption('Climate');
  await expect(titles(page)).toHaveText(['Cycle paths']);
});
