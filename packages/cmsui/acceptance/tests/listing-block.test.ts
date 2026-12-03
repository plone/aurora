import { expect, test } from '../../../tooling/playwright/test';
import { PLONE_BLOCK_TYPE } from '@plone/helpers';
import { login } from '../../../tooling/playwright/login';
import { createContent } from '../../../tooling/playwright/content';
import { waitForPlateEditorReady } from '../../../tooling/playwright/plate';
import type { APIRequestContext, Page } from '@playwright/test';

const PAGE_ID = 'listing-block-page';

const API = 'http://localhost:55001/plone';
const AUTH = `Basic ${Buffer.from('admin:secret').toString('base64')}`;

const getJSON = async (request: APIRequestContext, path: string) =>
  (
    await request.get(`${API}${path}`, {
      headers: { Accept: 'application/json', Authorization: AUTH },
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
    const values = page.getByRole('grid', { name: 'Value' });
    await expect(values).toContainText('Page');
    await expect(values).toContainText('News Item');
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
  });
});
