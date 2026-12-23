import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import { createContent } from '../../../tooling/playwright/content';
import { waitForPlateEditorReady } from '../../../tooling/playwright/plate';
import type { Locator, Page } from '@playwright/test';

// Each kind of value a criterion takes, entered in the sidebar and searched
// with the Plone backend: the operator of a criterion decides its control.

const daysAgo = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

/** The items of the folder, with the dates and tags the criteria search. */
const ITEMS = [
  {
    type: 'Document',
    title: 'Alpha',
    effective: '2025-02-01',
    subjects: ['garden'],
  },
  {
    type: 'Document',
    title: 'Beta',
    effective: '2025-06-01',
    subjects: ['garden', 'kids'],
  },
  { type: 'Document', title: 'Gamma', effective: daysAgo(10), subjects: [] },
  {
    type: 'News Item',
    title: 'Delta',
    effective: '2024-06-01',
    subjects: [],
  },
];

async function setup(page: Page) {
  await login(page);
  await createContent(page, {
    contentType: 'Document',
    contentId: 'kinds-folder',
    contentTitle: 'Kinds Folder',
  });
  for (const item of ITEMS) {
    await createContent(page, {
      contentType: item.type,
      contentId: item.title.toLowerCase(),
      contentTitle: item.title,
      path: '/kinds-folder',
      bodyModifier: (body) => ({
        ...body,
        effective: `${item.effective}T10:00:00`,
        subjects: item.subjects,
      }),
    });
  }
  // The listing lists what is inside the folder, by title.
  await createContent(page, {
    contentType: 'Document',
    contentId: 'kinds-listing',
    contentTitle: 'Kinds Listing',
    bodyModifier: (body) => ({
      ...body,
      blocks: {
        title: { '@type': 'title' },
        listing: {
          '@type': 'listing',
          headline: 'Kinds',
          querystring: {
            query: [
              {
                i: 'path',
                o: 'plone.app.querystring.operation.string.absolutePath',
                v: '/kinds-folder',
              },
            ],
            depth: 1,
            sort_on: 'sortable_title',
            sort_order: 'ascending',
          },
        },
      },
      blocks_layout: { items: ['title', 'listing'] },
    }),
  });

  await page.goto('/@@edit/kinds-listing');
  await waitForPlateEditorReady(page);
  await page
    .locator('[data-slate-editor]')
    .getByRole('heading', { name: 'Kinds', exact: true })
    .click();
  await expect(page.getByText('4 items match')).toBeVisible();
}

async function choose(page: Page, control: Locator, option: string) {
  await control.click();
  await page.getByRole('option', { name: option, exact: true }).click();
  await expect(page.getByRole('listbox')).toHaveCount(0);
}

/** Adds the second criterion, with its field and operator. */
async function addCriterion(page: Page, field: string, operator: string) {
  const card = page.getByRole('group', { name: 'Criterion 2' });
  // Right after the block is selected, the sidebar may still render once
  // more, and lose a click.
  await expect(async () => {
    if (!(await card.isVisible()))
      await page.getByRole('button', { name: 'Add criteria' }).click();
    await expect(card).toBeVisible({ timeout: 1000 });
  }).toPass();
  const fields = card.getByRole('combobox', { name: 'List content if' });
  await fields.fill(field);
  await page.getByRole('option', { name: field, exact: true }).click();
  await expect(page.getByRole('listbox')).toHaveCount(0);
  const operators = card.getByRole('button', { name: /Operator/ });
  if (!(await operators.textContent())?.includes(operator))
    await choose(page, operators, operator);
  return card;
}

/** Picks values from the list of a "Matches any of" criterion. */
async function pick(page: Page, card: Locator, values: string[]) {
  const input = card.getByRole('combobox', { name: 'Value' });
  for (const value of values) {
    await input.fill(value);
    await page.getByRole('option', { name: value, exact: true }).click();
  }
  await input.press('Escape');
  await expect(page.getByRole('listbox')).toHaveCount(0);
}

interface Case {
  field: string;
  operator: string;
  /** Enters the value in the open criterion. */
  enter: (page: Page, card: Locator) => Promise<void>;
  /** The values of the criterion's line. */
  summary: string[];
  /** The titles the query lists. */
  items: string[];
}

const CASES: Case[] = [
  {
    field: 'Type',
    operator: 'Matches none of',
    enter: (page, card) => pick(page, card, ['Page']),
    summary: ['Page'],
    items: ['Delta'],
  },
  {
    field: 'Tag',
    operator: 'Matches any of',
    enter: (page, card) => pick(page, card, ['garden']),
    summary: ['garden'],
    items: ['Alpha', 'Beta'],
  },
  {
    field: 'Tag',
    operator: 'Matches all of',
    enter: (page, card) => pick(page, card, ['garden', 'kids']),
    summary: ['garden', 'kids'],
    items: ['Beta'],
  },
  {
    field: 'Effective date',
    operator: 'Before date',
    enter: (_page, card) =>
      card.getByLabel('Value', { exact: true }).fill('2025-03-01'),
    summary: ['Mar 1, 2025'],
    items: ['Alpha', 'Delta'],
  },
  {
    field: 'Effective date',
    operator: 'Between dates',
    enter: async (_page, card) => {
      await card.getByLabel('From', { exact: true }).fill('2025-01-01');
      await card.getByLabel('To', { exact: true }).fill('2025-12-31');
    },
    summary: ['Jan 1, 2025 – Dec 31, 2025'],
    items: ['Alpha', 'Beta'],
  },
  {
    field: 'Effective date',
    operator: 'Within last',
    enter: (_page, card) =>
      card.getByLabel('Value', { exact: true }).fill('30'),
    summary: ['30 days'],
    items: ['Gamma'],
  },
  {
    field: 'Effective date',
    operator: 'Before today',
    enter: async (_page, card) => {
      await expect(card.getByLabel('Value', { exact: true })).toHaveCount(0);
    },
    summary: [],
    items: ['Alpha', 'Beta', 'Delta', 'Gamma'],
  },
  {
    field: 'Searchable text',
    operator: 'Contains',
    enter: (_page, card) =>
      card.getByLabel('Value', { exact: true }).fill('Gamma'),
    summary: ['Gamma'],
    items: ['Gamma'],
  },
];

test('each kind of value finds what Plone finds', async ({ page }) => {
  test.setTimeout(120_000); // eight criteria, each searched
  await setup(page);
  const listed = page.locator('[data-slate-editor] .block-listing__item');

  for (const { field, operator, enter, summary, items } of CASES) {
    await test.step(`${field} ${operator}`, async () => {
      const card = await addCriterion(page, field, operator);
      await enter(page, card);
      await card.getByRole('button', { name: 'Done' }).click();

      const line = page.getByRole('button', {
        name: new RegExp(`^Edit criterion: ${field} ${operator}`),
      });
      await expect(line).toBeVisible();
      for (const value of summary) await expect(line).toContainText(value);
      await expect(listed).toHaveText(items);

      // Back to the folder alone, for the next criterion.
      await line.click();
      await page
        .getByRole('group', { name: 'Criterion 2' })
        .getByRole('button', { name: 'Remove criterion' })
        .click();
      await expect(page.getByText('4 items match')).toBeVisible();
    });
  }
});

test('switching to an operator of another kind clears the value', async ({
  page,
}) => {
  test.slow(); // sets up a folder of items
  await setup(page);
  const card = await addCriterion(page, 'Effective date', 'Before date');
  await card.getByLabel('Value', { exact: true }).fill('2025-03-01');

  await choose(
    page,
    card.getByRole('button', { name: /Operator/ }),
    'After date',
  );
  await expect(card.getByLabel('Value', { exact: true })).toHaveValue(
    '2025-03-01',
  );

  await choose(
    page,
    card.getByRole('button', { name: /Operator/ }),
    'Between dates',
  );
  await expect(card.getByLabel('From', { exact: true })).toHaveValue('');
  await expect(card.getByLabel('To', { exact: true })).toHaveValue('');
});
