import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import { createContent } from '../../../tooling/playwright/content';

const apiURL =
  process.env.API_PATH ||
  `http://${process.env.BACKEND_HOST || '127.0.0.1'}:55001/${process.env.SITE_ID || 'plone'}`;

const authHeader = `Basic ${Buffer.from('admin:secret', 'utf8').toString('base64')}`;

/**
 * Opens the history page and waits for hydration: the toolbar back button is
 * rendered client-side only (Pluggable), so once it is visible the react-aria
 * widgets are interactive.
 */
async function openHistory(page: Parameters<typeof login>[0]) {
  await page.goto('/@@history/my-page');
  await expect(page.getByRole('link', { name: 'Back' })).toBeVisible();
}

/** Edits the document via the API so a new version is recorded. */
async function editTitle(page: Parameters<typeof login>[0], title: string) {
  const response = await page.request.patch(`${apiURL}/my-page`, {
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    data: { title },
  });
  expect(response.ok()).toBeTruthy();
}

test.describe('History route', () => {
  test.beforeEach(async ({ page }) => {
    await createContent(page, {
      contentType: 'Document',
      contentId: 'my-page',
      contentTitle: 'My Page',
    });
    await login(page);
  });

  test('lists the revision history of a document', async ({ page }) => {
    await page.goto('/@@history/my-page');

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Changes to "My Page"',
    );
    // the creation already yields at least one entry
    await expect(page.locator('tbody tr').first()).toBeVisible();
  });

  test('redirects anonymous visitors to the login', async ({ page }) => {
    // a published page: on private content the middleware already fails the
    // anonymous content fetch (error boundary) before the loader's auth
    // guard can redirect
    await createContent(page, {
      contentType: 'Document',
      contentId: 'public-page',
      contentTitle: 'Public Page',
      transition: 'publish',
    });
    await page.context().clearCookies();

    await page.goto('/@@history/public-page');

    await expect(page).toHaveURL(/\/login/);
  });

  test('navigates back to the content via the toolbar back button', async ({
    page,
  }) => {
    await openHistory(page);

    await page.getByRole('link', { name: 'Back' }).click();

    await expect(page).toHaveURL(/\/my-page$/);
    await expect(
      page.getByRole('heading', { name: 'My Page', exact: true }),
    ).toBeVisible();
  });

  test('asks for confirmation before reverting', async ({ page }) => {
    // two edits, so an older, revertable version exists
    await editTitle(page, 'My Page (v2)');
    await editTitle(page, 'My Page (v3)');

    await openHistory(page);

    await page.getByRole('button', { name: 'Actions for version 0' }).click();
    await page
      .getByRole('menuitem', { name: 'Revert to this version' })
      .click();

    // the menu popover is itself a (closing) dialog, so match by name
    const dialog = page.getByRole('dialog', {
      name: 'Revert to this version?',
    });
    await expect(dialog).toBeVisible();

    // cancelling closes the dialog without changing the content
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Changes to "My Page (v3)"',
    );
  });

  test('reverts to a previous version after confirmation', async ({ page }) => {
    await editTitle(page, 'My Page (v2)');
    await editTitle(page, 'My Page (v3)');

    await openHistory(page);

    await page.getByRole('button', { name: 'Actions for version 0' }).click();
    await page
      .getByRole('menuitem', { name: 'Revert to this version' })
      .click();
    const dialog = page.getByRole('dialog', {
      name: 'Revert to this version?',
    });
    await dialog.getByRole('button', { name: 'Revert' }).click();

    // the dialog closes on success and the loader revalidates: the title
    // shows the restored (oldest) state again
    await expect(dialog).toBeHidden();
    await expect(page.getByText('The content was reverted.')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Changes to "My Page"',
    );
  });

  test('shows an older revision via "View this revision"', async ({ page }) => {
    await editTitle(page, 'My Page (v2)');
    await editTitle(page, 'My Page (v3)');

    await openHistory(page);

    await page.getByRole('button', { name: 'Actions for version 0' }).click();
    await page.getByRole('menuitem', { name: 'View this revision' }).click();

    await expect(page).toHaveURL(/\?version=0$/);
    await expect(
      page.getByRole('heading', { name: 'My Page', exact: true }),
    ).toBeVisible();
  });

  test('does not leak old revisions to anonymous visitors', async ({
    page,
  }) => {
    // a published page whose original title differs from the current one
    await createContent(page, {
      contentType: 'Document',
      contentId: 'public-page',
      contentTitle: 'Old secret title',
      transition: 'publish',
    });
    const patch = await page.request.patch(`${apiURL}/public-page`, {
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: authHeader,
      },
      data: { title: 'Public title' },
    });
    expect(patch.ok()).toBeTruthy();

    // The backend protects the versions, so that visitors have to log in.
    await page.context().clearCookies();
    await page.goto('/public-page?version=0');

    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText('Old secret title')).toBeHidden();
  });

  test('never opens an old version in the editor', async ({ page }) => {
    await editTitle(page, 'My Page (v2)');

    await page.goto('/@@edit/my-page?version=0');

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'My Page (v2)',
    );
  });

  test('reviews the changes between two versions', async ({ page }) => {
    await editTitle(page, 'My New Page');
    await editTitle(page, 'My Newest Page');

    await openHistory(page);
    await page.getByRole('button', { name: 'Actions for version 1' }).click();
    await page.getByRole('menuitem', { name: 'Review changes' }).click();

    await expect(page).toHaveURL(/\/@@diff\/my-page\?base=0&compare=1$/);
    await expect(page.getByRole('heading', { name: 'Title' })).toBeVisible();
    await expect(page.locator('ins')).toContainText('New');

    // The display is in the URL, so that a link shows the same.
    await page.getByText('Unified', { exact: true }).click();
    await expect(page).toHaveURL(/view=unified/);

    await page.goto('/@@diff/my-page?base=1&compare=1');
    await expect(page.getByText('No differences')).toBeVisible();
  });

  test('shows the changes in the page itself', async ({ page }) => {
    const save = async (nodes: unknown[]) => {
      const response = await page.request.patch(`${apiURL}/my-page`, {
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: authHeader,
        },
        data: {
          blocks: { main: { '@type': 'plate', value: nodes } },
          blocks_layout: { items: ['main'] },
        },
      });
      expect(response.ok()).toBeTruthy();
    };
    await save([
      { id: 'a', type: 'p', children: [{ text: 'A small team in Bonn.' }] },
      { id: 'b', type: 'h2', children: [{ text: 'Contact' }] },
    ]);
    await save([
      {
        id: 'a',
        type: 'p',
        children: [
          { text: 'A growing team in ' },
          { text: 'Bonn', bold: true },
          { text: '.' },
        ],
      },
      { id: 'b', type: 'h3', children: [{ text: 'Contact' }] },
    ]);

    await page.goto('/@@diff/my-page?base=1&compare=2&view=unified');

    const content = page.getByRole('region', { name: 'Content' });
    await expect(content.locator('del')).toContainText('small');
    await expect(content.locator('ins')).toContainText('growing');
    await expect(content.locator('mark')).toHaveAttribute(
      'title',
      'Changed, Bold: No → Yes',
    );
    await expect(
      content.getByText('Type: Heading 2 → Heading 3'),
    ).toBeVisible();
    await expect(
      content.getByRole('heading', { name: 'Contact', level: 3 }),
    ).toBeVisible();
  });

  test('compares old versions with classic blocks', async ({ page }) => {
    for (const text of ['An old page', 'An older page']) {
      const response = await page.request.patch(`${apiURL}/my-page`, {
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: authHeader,
        },
        data: {
          blocks: {
            title: { '@type': 'title' },
            text: {
              '@type': 'slate',
              value: [{ type: 'p', children: [{ text }] }],
            },
          },
          blocks_layout: { items: ['title', 'text'] },
        },
      });
      expect(response.ok()).toBeTruthy();
    }

    await page.goto('/@@diff/my-page?base=1&compare=2&view=unified');

    const content = page.getByRole('region', { name: 'Content' });
    await expect(content.locator('del')).toContainText('old');
    await expect(content.locator('ins')).toContainText('older');
  });
});
