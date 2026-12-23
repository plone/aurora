import { expect, test } from '../../../tooling/playwright/test';
import {
  createContent,
  setWorkflowSeven,
} from '../../../tooling/playwright/content';

// Listing blocks saved by Volto: top-level `blocks` that the app migrates to
// the `main` region before the root loader fills the listings.

const voltoListingPage = (
  id: string,
  listing: Record<string, unknown>,
): Parameters<typeof createContent>[1] => ({
  contentType: 'Document',
  contentId: id,
  contentTitle: 'Volto listing',
  transition: 'publish',
  bodyModifier: (body) => ({
    ...body,
    blocks: {
      title: { '@type': 'title' },
      listing: { '@type': 'listing', ...listing },
    },
    blocks_layout: { items: ['title', 'listing'] },
  }),
});

test('a listing block saved by Volto lists the results of its query', async ({
  page,
}) => {
  // The query, the children of the page, as Volto saves it: a path relative
  // to the page, with a depth, and a descending sort order as `true`.
  await createContent(
    page,
    voltoListingPage('volto-listing', {
      headline: 'Children',
      querystring: {
        query: [
          {
            i: 'path',
            o: 'plone.app.querystring.operation.string.relativePath',
            v: '.',
          },
          {
            i: 'portal_type',
            o: 'plone.app.querystring.operation.selection.any',
            v: ['News Item'],
          },
        ],
        depth: '1',
        sort_on: 'sortable_title',
        sort_order: true,
      },
    }),
  );
  // Published with an expiration date in the future: `transition` sets one
  // in the past, and anonymous searches leave expired items out.
  const publish = (path: string) =>
    setWorkflowSeven(page, {
      path,
      review_state: 'publish',
      expires: '2099-01-01T00:00:00',
    });
  for (const [id, title] of [
    ['first-child', 'First child'],
    ['second-child', 'Second child'],
  ]) {
    await createContent(page, {
      contentType: 'News Item',
      contentId: id,
      contentTitle: title,
      path: 'volto-listing',
    });
    await publish(`volto-listing/${id}`);
  }
  // Outside the page: a search in the site root would list it too.
  await createContent(page, {
    contentType: 'News Item',
    contentId: 'elsewhere',
    contentTitle: 'Elsewhere',
  });
  await publish('elsewhere');

  await page.goto('/volto-listing');

  const content = page.locator('[data-slate-editor]');
  await expect(content.locator('.block-listing__headline')).toHaveText(
    'Children',
  );
  await expect(content.locator('.block-listing__title a')).toHaveText([
    'Second child',
    'First child',
  ]);
  await expect(
    content.getByRole('link', { name: 'First child' }),
  ).toHaveAttribute('href', '/volto-listing/first-child');
});

for (const [variation, summaries] of [
  ['summary', 1],
  // Aurora doesn't have it: the listing shows the default variation.
  ['imageGallery', 0],
] as const) {
  test(`a listing block saved by Volto with the ${variation} variation`, async ({
    page,
  }) => {
    await createContent(
      page,
      voltoListingPage('volto-listing-variation', {
        variation,
        querystring: {
          query: [
            {
              i: 'portal_type',
              o: 'plone.app.querystring.operation.selection.any',
              v: ['News Item'],
            },
          ],
        },
      }),
    );
    await createContent(page, {
      contentType: 'News Item',
      contentId: 'listed',
      contentTitle: 'Listed',
    });
    await setWorkflowSeven(page, {
      path: 'listed',
      review_state: 'publish',
      expires: '2099-01-01T00:00:00',
    });

    // The server renders the items, too.
    const html = await (
      await page.request.get('/volto-listing-variation')
    ).text();
    expect(html).toContain('block-listing__item');
    await page.goto('/volto-listing-variation');

    const content = page.locator('[data-slate-editor]');
    await expect(content.locator('.block-listing__item')).toHaveCount(1);
    await expect(
      content.locator('.block-listing__item[data-variation="summary"]'),
    ).toHaveCount(summaries);
  });
}

test('a listing block saved by Volto without criteria renders the page', async ({
  page,
}) => {
  await createContent(
    page,
    voltoListingPage('volto-listing-empty', {
      headline: 'No criteria',
      querystring: { query: [], sort_order: 'ascending' },
    }),
  );

  await page.goto('/volto-listing-empty');

  const content = page.locator('[data-slate-editor]');
  await expect(content.locator('.block-listing__headline')).toHaveText(
    'No criteria',
  );
  await expect(content.locator('.block-listing__empty')).toBeVisible();
});
