import { expect, test } from '../../../tooling/playwright/test';
import { PLONE_BLOCK_TYPE } from '@plone/helpers';
import { login } from '../../../tooling/playwright/login';
import { createContent } from '../../../tooling/playwright/content';
import { waitForPlateEditorReady } from '../../../tooling/playwright/plate';
import {
  acceptanceApiURL,
  acceptanceAuthorization,
} from '../../../tooling/playwright/backend';
import type { APIRequestContext, Page } from '@playwright/test';

const PAGE_ID = 'listing-block-page';

// The backend of the tests, as the content helpers find it.
const API = acceptanceApiURL();

const getJSON = async (request: APIRequestContext, path: string) =>
  (
    await request.get(`${API}${path}`, {
      headers: {
        Accept: 'application/json',
        Authorization: await acceptanceAuthorization(
          request,
          API,
          'admin',
          'secret',
        ),
      },
    })
  ).json();

const findListingBlocks = (value: unknown): Record<string, unknown>[] => {
  if (Array.isArray(value)) return value.flatMap(findListingBlocks);
  if (!value || typeof value !== 'object') return [];
  const node = value as Record<string, unknown>;
  const nested = Object.values(node).flatMap(findListingBlocks);
  return node['@type'] === 'listing' ? [node, ...nested] : nested;
};

async function setupListingBlockPage(page: Page) {
  await createContent(page, {
    contentType: 'Document',
    contentId: 'news-folder',
    contentTitle: 'News Folder',
  });

  await createContent(page, {
    contentType: 'Document',
    contentId: 'news-item-1',
    contentTitle: 'First News Article',
    contentDescription: 'Description of the first article',
    path: '/news-folder',
  });

  await createContent(page, {
    contentType: 'Document',
    contentId: 'news-item-2',
    contentTitle: 'Second News Article',
    contentDescription: 'Description of the second article',
    path: '/news-folder',
  });

  await createContent(page, {
    contentType: 'Document',
    contentId: PAGE_ID,
    contentTitle: 'Listing Block Page',
    transition: 'publish',
    bodyModifier: (body) => ({
      ...body,
      blocks: {
        __somersault__: {
          '@type': '__somersault__',
          value: [
            {
              type: 'title',
              children: [{ text: 'Listing Block Page' }],
            },
            {
              type: PLONE_BLOCK_TYPE,
              '@type': 'listing',
              headline: 'Latest News',
              querystring: {
                query: [
                  {
                    i: 'path',
                    o: 'plone.app.querystring.operation.string.path',
                    v: '/news-folder',
                  },
                ],
              },
              children: [{ text: '' }],
            },
          ],
        },
      },
      blocks_layout: {
        items: ['__somersault__'],
      },
    }),
  });

  await page.goto(`/@@edit/${PAGE_ID}`);
  await waitForPlateEditorReady(page);
}

async function createPagedFolder(page: Page, id: string) {
  await createContent(page, {
    contentType: 'Document',
    contentId: id,
    contentTitle: 'Paged Folder',
  });
  for (const title of ['Alpha', 'Beta', 'Gamma']) {
    await createContent(page, {
      contentType: 'Document',
      contentId: title.toLowerCase(),
      contentTitle: title,
      path: `/${id}`,
    });
  }
}

const childrenOf = (folder: string) => [
  {
    i: 'path',
    o: 'plone.app.querystring.operation.string.absolutePath',
    v: `/${folder}`,
  },
];

test.describe('Listing block', () => {
  test('displays listing block with headline and items in edit mode', async ({
    page,
  }) => {
    await login(page);
    await setupListingBlockPage(page);

    // Check headline is visible
    await expect(
      page.getByRole('heading', { name: 'Latest News' }),
    ).toBeVisible();

    // Check that items are displayed
    await expect(page.getByText('First News Article')).toBeVisible();
    await expect(page.getByText('Second News Article')).toBeVisible();

    // Check descriptions are visible
    await expect(
      page.getByText('Description of the first article'),
    ).toBeVisible();
    await expect(
      page.getByText('Description of the second article'),
    ).toBeVisible();
  });

  test('shows placeholder when no query is configured', async ({ page }) => {
    await login(page);
    await createContent(page, {
      contentType: 'Document',
      contentId: 'empty-listing-page',
      contentTitle: 'Empty Listing Page',
      transition: 'publish',
      bodyModifier: (body) => ({
        ...body,
        blocks: {
          __somersault__: {
            '@type': '__somersault__',
            value: [
              {
                type: 'title',
                children: [{ text: 'Empty Listing Page' }],
              },
              {
                type: PLONE_BLOCK_TYPE,
                '@type': 'listing',
                headline: 'No Query',
                children: [{ text: '' }],
              },
            ],
          },
        },
        blocks_layout: {
          items: ['__somersault__'],
        },
      }),
    });

    await page.goto('/@@edit/empty-listing-page');
    await waitForPlateEditorReady(page);

    await expect(
      page.getByText(
        'Add criteria in the sidebar to choose the content to list',
      ),
    ).toBeVisible();
  });

  test('displays listing block items in view', async ({ page }) => {
    await login(page);
    await setupListingBlockPage(page);

    // Wait for items to be fetched by the listing block edit component
    await expect(page.getByText('First News Article')).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByText('Second News Article')).toBeVisible({
      timeout: 10000,
    });

    // Save using the toolbar button
    const saveButton = page
      .locator('#toolbar')
      .getByRole('button', { name: /save/i })
      .first();
    await saveButton.click();
    await page.waitForLoadState('networkidle');

    // Navigate to the published view
    await page.goto(`/${PAGE_ID}`, { waitUntil: 'networkidle' });

    // Check headline is visible
    await expect(
      page.getByRole('heading', { name: 'Latest News' }),
    ).toBeVisible();

    // Check that items are displayed
    await expect(page.getByText('First News Article')).toBeVisible();
    await expect(page.getByText('Second News Article')).toBeVisible();

    // Check descriptions are visible
    await expect(
      page.getByText('Description of the first article'),
    ).toBeVisible();
    await expect(
      page.getByText('Description of the second article'),
    ).toBeVisible();
  });

  test('items are clickable in view', async ({ page }) => {
    await login(page);
    await setupListingBlockPage(page);

    // Wait for items to be fetched
    await expect(page.getByText('First News Article')).toBeVisible({
      timeout: 10000,
    });

    // Save using the toolbar button
    const saveButton = page
      .locator('#toolbar')
      .getByRole('button', { name: /save/i })
      .first();
    await saveButton.click();
    await page.waitForLoadState('networkidle');

    // Navigate to the published view
    await page.goto(`/${PAGE_ID}`, { waitUntil: 'networkidle' });

    // Click on the first article link
    await page.getByRole('link', { name: 'First News Article' }).click();

    // Should navigate to the article
    await expect(page).toHaveURL(/\/news-folder\/news-item-1$/);
    await expect(
      page.getByRole('heading', { name: 'First News Article' }),
    ).toBeVisible();
  });

  test('renders the items on the server, and the editor does not save them', async ({
    page,
    request,
  }) => {
    await login(page);
    await setupListingBlockPage(page);
    await expect(page.getByText('First News Article')).toBeVisible({
      timeout: 10000,
    });

    // Save from the editor, with the items the server and the preview give it.
    await page.getByRole('heading', { name: 'Listing Block Page' }).click();
    await page.keyboard.press('End');
    await page.keyboard.type(' saved');
    await page
      .locator('#toolbar')
      .getByRole('button', { name: /save/i })
      .first()
      .click();
    await expect(page).toHaveURL(new RegExp(`/${PAGE_ID}$`));

    const content = await getJSON(request, `/${PAGE_ID}`);
    const [listing] = findListingBlocks(content.blocks);
    expect(listing.querystring).toBeTruthy();
    expect(listing).not.toHaveProperty('items');

    // The server's HTML has the items, before any script runs.
    const html = await (await page.request.get(`/${PAGE_ID}`)).text();
    expect(html).toContain('First News Article');
    expect(html).toContain('Second News Article');
  });

  test('items are not links in the editor, so a click stays in it', async ({
    page,
  }) => {
    await login(page);
    await setupListingBlockPage(page);

    const editor = page.locator('[data-slate-editor]');
    await expect(editor.getByText('First News Article')).toBeVisible({
      timeout: 10000,
    });
    await expect(
      editor.getByRole('link', { name: 'First News Article' }),
    ).toHaveCount(0);

    await editor.getByText('First News Article').click();
    await expect(page).toHaveURL(new RegExp(`/@@edit/${PAGE_ID}$`));
  });

  test('switches the variation, in the editor and the published view', async ({
    page,
    request,
  }) => {
    await login(page);
    await setupListingBlockPage(page);

    const editor = page.locator('[data-slate-editor]');
    const items = editor.locator('.block-listing__item');
    const summaries = editor.locator(
      '.block-listing__item[data-variation="summary"]',
    );
    await expect(items.first()).toBeVisible();
    await expect(summaries).toHaveCount(0);
    const count = await items.count();

    await editor.getByText('Latest News').click();
    const variation = page
      .locator('#sidebar')
      .getByRole('button', { name: /Variation/ });
    await expect(variation).toContainText('Default');
    await variation.click();
    await expect(page.getByRole('option')).toHaveText(['Default', 'Summary']);
    await page.getByRole('option', { name: 'Summary' }).click();
    await expect(variation).toContainText('Summary');
    await expect(summaries).toHaveCount(count);

    await page
      .locator('#toolbar')
      .getByRole('button', { name: /save/i })
      .first()
      .click();
    // Not the edit form, whose URL ends the same: the page is saved.
    await expect(page).toHaveURL(`/${PAGE_ID}`);
    await expect(
      page.locator('.block-listing__item[data-variation="summary"]'),
    ).toHaveCount(count);

    const content = await getJSON(request, `/${PAGE_ID}`);
    const [listing] = findListingBlocks(content.blocks);
    expect(listing.variation).toBe('summary');
  });

  test('renders a listing saved by Volto, with several types and a depth', async ({
    page,
  }) => {
    await login(page);
    await createContent(page, {
      contentType: 'Document',
      contentId: 'news-folder',
      contentTitle: 'News Folder',
    });
    for (const id of ['news-item-1', 'news-item-2']) {
      await createContent(page, {
        contentType: 'Document',
        contentId: id,
        contentTitle:
          id === 'news-item-1' ? 'First News Article' : 'Second News Article',
        path: '/news-folder',
      });
    }
    // The shape Volto saves: a top-level block, the values of "Matches any
    // of" as a list, and the depth of the path criteria apart.
    await createContent(page, {
      contentType: 'Document',
      contentId: 'volto-listing',
      contentTitle: 'Volto Listing',
      bodyModifier: (body) => ({
        ...body,
        blocks: {
          title: { '@type': 'title' },
          listing: {
            '@type': 'listing',
            headline: 'From Volto',
            variation: 'default',
            querystring: {
              query: [
                {
                  i: 'portal_type',
                  o: 'plone.app.querystring.operation.selection.any',
                  v: ['Document', 'News Item'],
                },
                {
                  i: 'path',
                  o: 'plone.app.querystring.operation.string.absolutePath',
                  v: '/news-folder',
                },
              ],
              depth: 1,
              sort_on: 'sortable_title',
            },
          },
        },
        blocks_layout: { items: ['title', 'listing'] },
      }),
    });

    // Depth 1 lists what is in the folder, not the folder itself.
    const html = await (await page.request.get('/volto-listing')).text();
    expect(html).toContain('First News Article');
    expect(html).toContain('Second News Article');
    await page.goto('/volto-listing');
    const items = page.locator('.block-listing__item');
    await expect(items).toHaveCount(2);
    await expect(items.filter({ hasText: 'News Folder' })).toHaveCount(0);

    // The editor shows every stored value of the criterion.
    await page.goto('/@@edit/volto-listing');
    await waitForPlateEditorReady(page);
    await page.locator('[data-slate-editor]').getByText('From Volto').click();
    await page.getByRole('button', { name: /^Edit criterion: Type/ }).click();
    const values = page.getByRole('grid', { name: 'Value' });
    await expect(values).toContainText('Page');
    await expect(values).toContainText('News Item');
  });

  test('the query reads as a summary, and opens one criterion at a time', async ({
    page,
  }) => {
    await login(page);
    await createPagedFolder(page, 'summary-folder');
    await createContent(page, {
      contentType: 'Document',
      contentId: 'summary-listing',
      contentTitle: 'Summary Listing',
      bodyModifier: (body) => ({
        ...body,
        blocks: {
          title: { '@type': 'title' },
          listing: {
            '@type': 'listing',
            headline: 'Summarized',
            querystring: {
              query: [
                {
                  i: 'portal_type',
                  o: 'plone.app.querystring.operation.selection.any',
                  v: ['Document'],
                },
                ...childrenOf('summary-folder'),
              ],
              depth: 1,
              sort_on: 'sortable_title',
              b_size: 2,
            },
          },
        },
        blocks_layout: { items: ['title', 'listing'] },
      }),
    });

    const searches: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('@querystringSearch'))
        searches.push(decodeURIComponent(request.url()));
    });
    await page.goto('/@@edit/summary-listing');
    await waitForPlateEditorReady(page);
    await page
      .locator('[data-slate-editor]')
      .getByRole('heading', { name: 'Summarized', exact: true })
      .click();

    // Each criterion is one line, with the titles of its values.
    const type = page.getByRole('button', { name: /^Edit criterion: Type/ });
    const location = page.getByRole('button', {
      name: /^Edit criterion: Location/,
    });
    await expect(type).toContainText('Page');
    await expect(location).toContainText('/summary-folder');
    await expect(location).toContainText('1 level deep');
    // The widget counts what the query finds, live.
    await expect(page.getByText('3 items match')).toBeVisible();
    await expect(page.getByText('2 pages')).toBeVisible();

    // The depth is set in the path criterion.
    await location.click();
    const depth = page.getByLabel('Depth');
    await expect(depth).toHaveValue('1');
    await depth.fill('2');
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(
      page.getByRole('button', { name: /^Edit criterion: Location/ }),
    ).toBeFocused();
    await expect(
      page.getByRole('button', { name: /^Edit criterion: Location/ }),
    ).toContainText('2 levels deep');
    // The preview of the block and the count share one search.
    const deeper = () =>
      searches.filter((url) => url.includes('"depth":2')).length;
    await expect.poll(deeper).toBe(1);
    // Two levels deep, the folder is in its own listing.
    await expect(page.getByText('4 items match')).toBeVisible();
    await expect(page.locator('.block-listing__item')).toHaveCount(2);
    expect(deeper()).toBe(1);

    // A criterion that finds nothing says so.
    await page
      .getByRole('button', { name: /^Edit criterion: Location/ })
      .click();
    await page.getByLabel('Value').fill('/nowhere');
    await expect(page.getByText('No items match.')).toBeVisible();
  });

  test('starts a new listing from the items inside its page', async ({
    page,
  }) => {
    await login(page);
    await createContent(page, {
      contentType: 'Document',
      contentId: 'starter-page',
      contentTitle: 'Starter Page',
      bodyModifier: (body) => ({
        ...body,
        blocks: {
          title: { '@type': 'title' },
          listing: {
            '@type': 'listing',
            headline: 'Started',
            querystring: { query: [] },
          },
        },
        blocks_layout: { items: ['title', 'listing'] },
      }),
    });
    for (const title of ['Inside One', 'Inside Two']) {
      await createContent(page, {
        contentType: 'Document',
        contentId: title.toLowerCase().replace(' ', '-'),
        contentTitle: title,
        path: '/starter-page',
      });
    }

    await page.goto('/@@edit/starter-page');
    await waitForPlateEditorReady(page);
    await page.locator('.block-listing__placeholder').click();

    const starters = page.getByRole('group', { name: 'Or start from' });
    await expect(
      starters.getByRole('button', { name: 'Latest news' }),
    ).toBeVisible();
    await starters
      .getByRole('button', { name: 'Items inside this page' })
      .click();

    // The starter fills the query, and the focus goes to its first line.
    const location = page.getByRole('button', {
      name: /^Edit criterion: Location/,
    });
    await expect(location).toContainText('this page');
    await expect(location).toContainText('1 level deep');
    await expect(location).toBeFocused();
    await expect(page.getByText('2 items match')).toBeVisible();
    await expect(starters).toHaveCount(0);
    const editor = page.locator('[data-slate-editor]');
    await expect(editor.locator('.block-listing__item')).toHaveText([
      'Inside One',
      'Inside Two',
    ]);
  });

  test('builds a query from scratch, and saves it', async ({
    page,
    request,
  }) => {
    test.setTimeout(60_000); // builds three criteria and saves the page
    await login(page);
    await createPagedFolder(page, 'built-folder');
    await createContent(page, {
      contentType: 'News Item',
      contentId: 'delta',
      contentTitle: 'Delta',
      path: '/built-folder',
    });
    await createContent(page, {
      contentType: 'Document',
      contentId: 'built-listing',
      contentTitle: 'Built Listing',
      bodyModifier: (body) => ({
        ...body,
        blocks: {
          title: { '@type': 'title' },
          listing: {
            '@type': 'listing',
            headline: 'Built',
            querystring: { query: [] },
          },
        },
        blocks_layout: { items: ['title', 'listing'] },
      }),
    });

    await page.goto('/@@edit/built-listing');
    await waitForPlateEditorReady(page);
    await page.locator('.block-listing__placeholder').click();
    const addCriterion = page.getByRole('button', { name: 'Add criteria' });
    const editor = page.locator('[data-slate-editor]');

    // A criterion with several values, chosen from the vocabulary.
    await addCriterion.click();
    let card = page.getByRole('group', { name: 'Criterion 1' });
    await card.getByRole('combobox', { name: 'List content if' }).fill('Type');
    await page.getByRole('option', { name: 'Type', exact: true }).click();
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await expect(card.getByRole('button', { name: /Operator/ })).toContainText(
      'Matches any of',
    );
    const values = card.getByRole('combobox', { name: 'Value' });
    for (const type of ['Page', 'News Item']) {
      await values.fill(type);
      await page.getByRole('option', { name: type, exact: true }).click();
    }
    await values.press('Escape');
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await card.getByRole('button', { name: 'Done' }).click();
    const type = page.getByRole('button', { name: /^Edit criterion: Type/ });
    await expect(type).toContainText('Page');
    await expect(type).toContainText('News Item');

    // A criterion with a value to type, and the depth of a path.
    await addCriterion.click();
    card = page.getByRole('group', { name: 'Criterion 2' });
    await card.getByRole('combobox', { name: 'List content if' }).fill('Loc');
    await page.getByRole('option', { name: 'Location', exact: true }).click();
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await card.getByLabel('Value').fill('/built-folder');
    await card.getByLabel('Depth').fill('1');
    await card.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByText('4 items match')).toBeVisible();

    // A criterion whose operator takes no value.
    await addCriterion.click();
    card = page.getByRole('group', { name: 'Criterion 3' });
    await card.getByRole('combobox', { name: 'List content if' }).fill('Creat');
    await page
      .getByRole('option', { name: 'Creation date', exact: true })
      .click();
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await card.getByRole('button', { name: /Operator/ }).click();
    await page.getByRole('option', { name: 'Today', exact: true }).click();
    await expect(card.getByLabel('Value')).toHaveCount(0);
    await card.getByRole('button', { name: 'Done' }).click();
    await expect(
      page.getByRole('button', { name: /^Edit criterion: Creation date/ }),
    ).toContainText('Today');
    await expect(page.getByText('4 items match')).toBeVisible();

    // Removing a value, then a criterion, changes what the query finds.
    await type.click();
    card = page.getByRole('group', { name: 'Criterion 1' });
    await card.getByRole('button', { name: /Remove.*News Item/ }).click();
    await card.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByText('3 items match')).toBeVisible();
    await page.getByRole('button', { name: /^Edit criterion: Type/ }).click();
    await page
      .getByRole('group', { name: 'Criterion 1' })
      .getByRole('button', { name: 'Remove criterion' })
      .click();
    await expect(
      page.getByRole('button', { name: /^Edit criterion:/ }),
    ).toHaveCount(2);
    await expect(page.getByText('4 items match')).toBeVisible();

    // The order and the size of the pages.
    await page.getByRole('button', { name: /Sort by/ }).click();
    await page
      .getByRole('option', { name: 'Sortable Title', exact: true })
      .click();
    await page.getByRole('radio', { name: 'Descending' }).click();
    await page.getByLabel('Per page').fill('2');
    await expect(page.getByText('2 pages')).toBeVisible();
    await expect(editor.locator('.block-listing__item')).toHaveText([
      'Gamma',
      'Delta',
    ]);

    // The query is saved as Plone stores it, and the page lists its items.
    await page
      .locator('#toolbar')
      .getByRole('button', { name: /save/i })
      .first()
      .click();
    await expect(page).toHaveURL(/^[^@]*\/built-listing$/);
    // The editor saves the page as one document, in the "main" block.
    const saved = await getJSON(request, '/built-listing');
    const [listing] = findListingBlocks(saved.blocks.main);
    expect(listing.querystring).toMatchObject({
      query: [
        {
          i: 'path',
          o: 'plone.app.querystring.operation.string.absolutePath',
          v: '/built-folder',
        },
        { i: 'created', o: 'plone.app.querystring.operation.date.today' },
      ],
      depth: 1,
      sort_on: 'sortable_title',
      sort_order: 'descending',
      b_size: 2,
    });
    await expect(page.locator('.block-listing__item')).toHaveText([
      'Gamma',
      'Delta',
    ]);
  });

  test('pages the results, with the page in the URL as Volto does', async ({
    page,
  }) => {
    await login(page);
    await createContent(page, {
      contentType: 'Document',
      contentId: 'paged-folder',
      contentTitle: 'Paged Folder',
    });
    for (const title of ['Alpha', 'Beta', 'Gamma']) {
      await createContent(page, {
        contentType: 'Document',
        contentId: title.toLowerCase(),
        contentTitle: title,
        path: '/paged-folder',
      });
    }
    await createContent(page, {
      contentType: 'Document',
      contentId: 'paged-listing',
      contentTitle: 'Paged Listing',
      bodyModifier: (body) => ({
        ...body,
        blocks: {
          title: { '@type': 'title' },
          listing: {
            '@type': 'listing',
            headline: 'One per page',
            querystring: {
              query: [
                {
                  i: 'path',
                  o: 'plone.app.querystring.operation.string.absolutePath',
                  v: '/paged-folder',
                },
              ],
              depth: 1,
              sort_on: 'sortable_title',
              b_size: 1,
            },
          },
        },
        blocks_layout: { items: ['title', 'listing'] },
      }),
    });

    await page.goto('/paged-listing');
    const items = page.locator('.block-listing__item');
    const pages = page.getByRole('navigation', { name: 'Pagination' });
    await expect(items).toHaveText(['Alpha']);
    await expect(pages.locator('[aria-current="page"]')).toHaveText('1');

    await pages.getByRole('link', { name: 'Page 2' }).click();
    await expect(page).toHaveURL(/\/paged-listing\?page=2#listing-listing$/);
    await expect(items).toHaveText(['Beta']);
    await expect(pages.locator('[aria-current="page"]')).toHaveText('2');

    // The server renders the page in the URL.
    const html = await (await page.request.get('/paged-listing?page=3')).text();
    expect(html).toContain('Gamma');
    expect(html).not.toContain('>Alpha<');

    // The editor's preview pages with the same pagination, with buttons.
    await page.goto('/@@edit/paged-listing');
    await waitForPlateEditorReady(page);
    const editor = page.locator('[data-slate-editor]');
    const preview = editor.getByRole('navigation', { name: 'Pagination' });
    await expect(editor.locator('.block-listing__item')).toHaveText(['Alpha']);
    await preview.getByRole('button', { name: 'Page 3' }).click();
    await expect(editor.locator('.block-listing__item')).toHaveText(['Gamma']);
    await expect(preview.locator('[aria-current="page"]')).toHaveText('3');
    await expect(page).toHaveURL(/\/@@edit\/paged-listing$/);
  });

  test('shows the last page for a page past it', async ({ page }) => {
    await login(page);
    await createPagedFolder(page, 'past-folder');
    await createContent(page, {
      contentType: 'Document',
      contentId: 'past-listing',
      contentTitle: 'Past Listing',
      bodyModifier: (body) => ({
        ...body,
        blocks: {
          title: { '@type': 'title' },
          listing: {
            '@type': 'listing',
            querystring: {
              query: childrenOf('past-folder'),
              depth: 1,
              sort_on: 'sortable_title',
              b_size: 1,
            },
          },
        },
        blocks_layout: { items: ['title', 'listing'] },
      }),
    });

    await page.goto('/past-listing?page=9');

    await expect(page.locator('.block-listing__item')).toHaveText(['Gamma']);
    const pages = page.getByRole('navigation', { name: 'Pagination' });
    await expect(pages.locator('[aria-current="page"]')).toHaveText('3');
  });

  test('pages a listing saved before Volto had block schemas', async ({
    page,
  }) => {
    await login(page);
    await createPagedFolder(page, 'legacy-folder');
    // Old Volto versions keep the query and its options in the block.
    await createContent(page, {
      contentType: 'Document',
      contentId: 'legacy-listing',
      contentTitle: 'Legacy Listing',
      bodyModifier: (body) => ({
        ...body,
        blocks: {
          title: { '@type': 'title' },
          listing: {
            '@type': 'listing',
            headline: 'Legacy',
            query: childrenOf('legacy-folder'),
            depth: 1,
            sort_on: 'sortable_title',
            b_size: 1,
          },
        },
        blocks_layout: { items: ['title', 'listing'] },
      }),
    });

    await page.goto('/legacy-listing');
    const pages = page.getByRole('navigation', { name: 'Pagination' });
    await expect(page.locator('.block-listing__item')).toHaveText(['Alpha']);
    // Every page, with the page size of the block, not the default one.
    await pages.getByRole('link', { name: 'Page 3' }).click();
    await expect(page.locator('.block-listing__item')).toHaveText(['Gamma']);

    // The editor previews it instead of asking for criteria.
    await page.goto('/@@edit/legacy-listing');
    await waitForPlateEditorReady(page);
    const editor = page.locator('[data-slate-editor]');
    await expect(editor.locator('.block-listing__item')).toHaveText(['Alpha']);
    await expect(editor.locator('.block-listing__placeholder')).toHaveCount(0);

    // The query widget shows its criterion, so the editor changes it.
    await editor.getByRole('heading', { name: 'Legacy', exact: true }).click();
    await page
      .getByRole('button', { name: /^Edit criterion: Location/ })
      .click();
    await expect(page.getByLabel('Value')).toHaveValue('/legacy-folder');
  });

  test('pages each listing without an id on its own', async ({ page }) => {
    await login(page);
    await createPagedFolder(page, 'idless-folder');
    const listing = (headline: string) => ({
      type: PLONE_BLOCK_TYPE,
      '@type': 'listing',
      headline,
      querystring: {
        query: childrenOf('idless-folder'),
        depth: 1,
        sort_on: 'sortable_title',
        b_size: 1,
      },
      children: [{ text: '' }],
    });
    await createContent(page, {
      contentType: 'Document',
      contentId: 'idless-listings',
      contentTitle: 'Listings Without Ids',
      bodyModifier: (body) => ({
        ...body,
        blocks: {
          main: {
            '@type': 'plate',
            value: [
              { type: 'title', children: [{ text: 'Listings Without Ids' }] },
              listing('First'),
              listing('Second'),
            ],
          },
        },
        blocks_layout: { items: ['main'] },
      }),
    });

    await page.goto('/idless-listings');
    const navs = page.getByRole('navigation', { name: 'Pagination' });
    await expect(navs).toHaveCount(2);
    await navs.nth(1).getByRole('link', { name: 'Page 2' }).click();

    // Only the second listing moves to its second page.
    const items = page.locator('.block-listing__item');
    await expect(items).toHaveText(['Alpha', 'Beta']);
    await expect(page).not.toHaveURL(/[?&]page=/);
    await expect(navs.nth(0).locator('[aria-current="page"]')).toHaveText('1');
    await expect(navs.nth(1).locator('[aria-current="page"]')).toHaveText('2');
  });

  test('continues another listing of the same query, with an offset', async ({
    page,
  }) => {
    await login(page);
    await createPagedFolder(page, 'offset-folder');
    const listing = (id: string, headline: string, options: object) => ({
      type: PLONE_BLOCK_TYPE,
      '@type': 'listing',
      id,
      headline,
      querystring: {
        query: childrenOf('offset-folder'),
        depth: 1,
        sort_on: 'sortable_title',
        ...options,
      },
      children: [{ text: '' }],
    });
    await createContent(page, {
      contentType: 'Document',
      contentId: 'offset-listings',
      contentTitle: 'Offset Listings',
      bodyModifier: (body) => ({
        ...body,
        blocks: {
          main: {
            '@type': 'plate',
            value: [
              { type: 'title', children: [{ text: 'Offset Listings' }] },
              listing('featured', 'Featured', { limit: 1 }),
              listing('rest', 'The rest', { offset: 1, b_size: 1 }),
            ],
          },
        },
        blocks_layout: { items: ['main'] },
      }),
    });

    await page.goto('/offset-listings');
    const items = page.locator('.block-listing__item');
    // No item twice, and no page past the two results the offset leaves.
    await expect(items).toHaveText(['Alpha', 'Beta']);
    const pages = page.getByRole('navigation', { name: 'Pagination' });
    await expect(pages.getByRole('link', { name: 'Page 2' })).toBeVisible();
    await expect(pages.getByRole('link', { name: 'Page 3' })).toHaveCount(0);
    await pages.getByRole('link', { name: 'Page 2' }).click();
    await expect(items).toHaveText(['Alpha', 'Gamma']);

    // The editor previews the same items, and counts only those.
    await page.goto('/@@edit/offset-listings');
    await waitForPlateEditorReady(page);
    const editor = page.locator('[data-slate-editor]');
    await expect(editor.locator('.block-listing__item')).toHaveText([
      'Alpha',
      'Beta',
    ]);
    await editor
      .getByRole('heading', { name: 'The rest', exact: true })
      .click();
    await expect(
      page.getByRole('status').filter({ hasText: 'items match' }),
    ).toHaveText(/2 items match/);

    // A larger offset skips more of the results.
    await page.getByLabel('Skip the first').fill('2');
    await expect(editor.locator('.block-listing__item')).toHaveText([
      'Alpha',
      'Gamma',
    ]);
    await expect(
      page.getByRole('status').filter({ hasText: 'item matches' }),
    ).toHaveText(/1 item matches/);
  });

  test('styles the placeholder with the content styles, not Tailwind', async ({
    page,
  }) => {
    await login(page);
    await createContent(page, {
      contentType: 'Document',
      contentId: 'placeholder-listing',
      contentTitle: 'Placeholder Listing',
      bodyModifier: (body) => ({
        ...body,
        blocks: {
          title: { '@type': 'title' },
          listing: { '@type': 'listing', querystring: { query: [] } },
        },
        blocks_layout: { items: ['title', 'listing'] },
      }),
    });

    await page.goto('/@@edit/placeholder-listing');
    await waitForPlateEditorReady(page);

    const placeholder = page.locator('.block-listing__placeholder');
    await expect(placeholder).toHaveCSS('display', 'flex');
    await expect(placeholder).toHaveCSS('text-align', 'center');
    // A theme changes it with the block's tokens.
    await placeholder.evaluate((element) =>
      element.style.setProperty(
        '--block-listing-placeholder-background',
        'rgb(255, 0, 0)',
      ),
    );
    await expect(placeholder).toHaveCSS('background-color', 'rgb(255, 0, 0)');
  });
});
