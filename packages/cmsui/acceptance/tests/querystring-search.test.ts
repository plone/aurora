import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import { createContent } from '../../../tooling/playwright/content';

// The Listing block's editor preview fetches its results from this route,
// with the block's querystring value: its criteria and search options.
function querystringSearchURL(querystring: unknown) {
  return `/@querystringSearch?query=${encodeURIComponent(JSON.stringify(querystring))}`;
}

test('The querystring search route returns the matching content as JSON', async ({
  page,
}) => {
  await login(page);
  await createContent(page, {
    contentType: 'Document',
    contentId: 'querystring-target',
    contentTitle: 'Querystring target zebracorn',
  });

  const response = await page.request.get(
    querystringSearchURL({
      query: [
        {
          i: 'SearchableText',
          o: 'plone.app.querystring.operation.string.contains',
          v: 'zebracorn',
        },
      ],
    }),
  );

  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('application/json');
  const body = await response.json();
  expect(body.items_total).toBe(1);
  expect(body.items[0].title).toBe('Querystring target zebracorn');
});

test('The querystring search route returns no results for an empty query', async ({
  page,
}) => {
  await login(page);

  const response = await page.request.get(querystringSearchURL({ query: [] }));

  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ items: [], items_total: 0 });
});

test('The querystring search route applies the search options', async ({
  page,
}) => {
  await login(page);
  for (const title of ['Alpha okapi', 'Beta okapi', 'Gamma okapi']) {
    await createContent(page, {
      contentType: 'Document',
      contentId: title.toLowerCase().replace(' ', '-'),
      contentTitle: title,
    });
  }

  const response = await page.request.get(
    querystringSearchURL({
      query: [
        {
          i: 'SearchableText',
          o: 'plone.app.querystring.operation.string.contains',
          v: 'okapi',
        },
      ],
      sort_on: 'sortable_title',
      sort_order: 'descending',
      limit: 2,
    }),
  );

  const body = await response.json();
  expect(body.items.map((item: { title: string }) => item.title)).toEqual([
    'Gamma okapi',
    'Beta okapi',
  ]);
});

test('The querystring search route takes a list of criteria, as it did before it took options', async ({
  page,
}) => {
  await login(page);
  await createContent(page, {
    contentType: 'Document',
    contentId: 'querystring-list',
    contentTitle: 'Querystring list quokka',
  });

  const response = await page.request.get(
    querystringSearchURL([
      {
        i: 'SearchableText',
        o: 'plone.app.querystring.operation.string.contains',
        v: 'quokka',
      },
    ]),
  );

  const body = await response.json();
  expect(body.items_total).toBe(1);
  expect(body.items[0].title).toBe('Querystring list quokka');
});
