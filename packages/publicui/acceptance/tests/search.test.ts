import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../../../tooling/playwright/test';
import {
  createContent,
  setWorkflowSeven,
} from '../../../tooling/playwright/content';

// The search page, with the default theme (Agave).

const TITLE = 'Zephyrine harbour guide';
const DESCRIPTION = 'Tides, moorings and the Zephyrine lighthouse.';

test.beforeEach(async ({ page }) => {
  await createContent(page, {
    contentType: 'Document',
    contentId: 'zephyrine-guide',
    contentTitle: TITLE,
    contentDescription: DESCRIPTION,
  });
  // Published with an expiry date in the future: the helper's default
  // one is in the past, and anonymous search leaves expired items out.
  await setWorkflowSeven(page, {
    path: 'zephyrine-guide',
    review_state: 'publish',
    expires: '2099-12-31T00:00:00',
  });
});

/** The search page's own field, not the header's search widget. */
const searchField = (page: Page) =>
  page
    .locator('.content-area')
    .getByRole('searchbox', { name: 'Search terms' });

/**
 * The elements from the input up to its form that draw a border, so the
 * field has exactly one.
 */
const bordered = (field: Locator) =>
  field.evaluate((input) => {
    const found: string[] = [];
    let element: Element | null = input;
    while (element) {
      const style = getComputedStyle(element);
      const visible = ['top', 'right', 'bottom', 'left'].some(
        (side) =>
          style.getPropertyValue(`border-${side}-style`) !== 'none' &&
          parseFloat(style.getPropertyValue(`border-${side}-width`)) > 0,
      );
      if (visible) {
        found.push(element.tagName.toLowerCase());
      }
      if (element.tagName === 'FORM') {
        break;
      }
      element = element.parentElement;
    }
    return found;
  });

test('results render for a matching query', async ({ page }) => {
  await page.goto('/search?SearchableText=zephyrine');
  const results = page.getByRole('region', { name: 'Search results' });

  await expect(results.getByRole('status')).toContainText('1 result for');
  const link = results.getByRole('link', { name: TITLE });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href', /\/zephyrine-guide$/);
  await expect(results.getByRole('heading', { name: TITLE })).toBeVisible();
  await expect(results.getByText(DESCRIPTION)).toBeVisible();
  await expect(
    results.getByRole('combobox', { name: 'Sort by' }),
  ).toBeVisible();
});

test('the search field has exactly one border', async ({ page }) => {
  await page.goto('/search?SearchableText=zephyrine');
  const field = searchField(page);
  await expect(field).toBeVisible();
  await expect(field).toHaveValue('zephyrine');
  // The wrapper draws the border; the input inside has none.
  expect(await bordered(field)).toEqual(['div']);
});

test('a query without matches shows the empty state', async ({ page }) => {
  await page.goto('/search?SearchableText=qxjzvwkpfl');
  const results = page.getByRole('region', { name: 'Search results' });

  await expect(results.getByRole('status')).toContainText('No results for');
  await expect(results.getByText('Nothing found')).toBeVisible();
  await expect(results.getByRole('link')).toHaveCount(0);
  await expect(results.getByRole('combobox', { name: 'Sort by' })).toHaveCount(
    0,
  );
});

test('the focused search field shows a focus indicator', async ({ page }) => {
  await page.goto('/search?SearchableText=zephyrine');
  const field = searchField(page);
  const wrapper = field.locator('..');
  const look = () =>
    wrapper.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        outline:
          style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0,
        borderColor: style.borderTopColor,
      };
    });

  const before = await look();
  expect(before.outline).toBe(false);

  // Reach the field from the keyboard: from the submit button, back one.
  await page
    .locator('.content-area')
    .getByRole('button', { name: 'Search' })
    .focus();
  await page.keyboard.press('Shift+Tab');
  await expect(field).toBeFocused();

  const after = await look();
  expect(
    after.outline || after.borderColor !== before.borderColor,
    'an outline or a border colour change marks the focus',
  ).toBe(true);
});
