import { expect, test } from '../../../tooling/playwright/test';
import { PLONE_BLOCK_TYPE } from '@plone/helpers';
import { login } from '../../../tooling/playwright/login';
import { createContent } from '../../../tooling/playwright/content';
import { waitForPlateEditorReady } from '../../../tooling/playwright/plate';

const TARGET_ID = 'teaser-target-document';
const TARGET_TITLE = 'Teaser target document';
const TARGET_DESCRIPTION = 'Teaser target description';
const PAGE_ID = 'teaser-block-edit-page';

async function setupTeaserBlockPage(
  page: Parameters<typeof test>[0]['page'],
  teaser: Record<string, unknown> = {},
) {
  await createContent(page, {
    contentType: 'Document',
    contentId: TARGET_ID,
    contentTitle: TARGET_TITLE,
    contentDescription: TARGET_DESCRIPTION,
    transition: 'publish',
  });

  await createContent(page, {
    contentType: 'Document',
    contentId: PAGE_ID,
    contentTitle: 'Teaser block edit page',
    transition: 'publish',
    bodyModifier: (body) => ({
      ...body,
      blocks: {
        main: {
          '@type': 'plate',
          value: [
            {
              type: 'title',
              children: [{ text: 'Teaser block edit page' }],
            },
            {
              type: 'p',
              children: [{ text: 'Text before teaser' }],
            },
            {
              type: PLONE_BLOCK_TYPE,
              '@type': 'teaser',
              ...teaser,
              children: [{ text: '' }],
            },
            {
              type: 'p',
              children: [{ text: 'Text after teaser' }],
            },
          ],
        },
      },
      blocks_layout: {
        items: [],
      },
    }),
  });

  await page.goto(`/@@edit/${PAGE_ID}`);
  await waitForPlateEditorReady(page);
  await page
    .locator('#toolbar')
    .getByRole('button', { name: 'Settings' })
    .click();
}

test('Teaser block shows placeholder while source is not selected', async ({
  page,
}) => {
  await login(page);
  await setupTeaserBlockPage(page);

  await expect(page.getByText('Add your teaser')).toBeVisible();
});

test('Teaser block integrates Aurora object browser trigger in edit mode', async ({
  page,
}) => {
  await login(page);
  await setupTeaserBlockPage(page);

  await expect(
    page.getByRole('button', { name: /select content/i }),
  ).toHaveCount(1);
});

test('Teaser block takes a pasted URL of the site as its target', async ({
  page,
  baseURL,
}) => {
  await login(page);
  await setupTeaserBlockPage(page);

  const placeholder = page.getByRole('group', { name: 'Add a teaser' });
  const input = placeholder.getByRole('textbox', { name: 'Link URL' });
  await input.fill(`${baseURL}/${TARGET_ID}`);
  await input.press('Enter');

  // The URL becomes the item itself, with its title and description.
  await expect(placeholder).toHaveCount(0);
  await expect(page.getByText(TARGET_TITLE)).toBeVisible();
  await expect(page.getByText(TARGET_DESCRIPTION)).toBeVisible();
});

test('Teaser block takes a pasted external URL as its target', async ({
  page,
}) => {
  await login(page);
  await setupTeaserBlockPage(page);

  const placeholder = page.getByRole('group', { name: 'Add a teaser' });
  const input = placeholder.getByRole('textbox', { name: 'Link URL' });
  await input.fill('plone.org');
  await placeholder.getByRole('button', { name: 'Use this link' }).click();

  await expect(placeholder).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'plone.org' })).toBeVisible();
});

test('Teaser block says so when the pasted text is no link', async ({
  page,
}) => {
  await login(page);
  await setupTeaserBlockPage(page);

  const placeholder = page.getByRole('group', { name: 'Add a teaser' });
  const input = placeholder.getByRole('textbox', { name: 'Link URL' });
  await input.fill('not a link');
  await input.press('Enter');

  await expect(placeholder.getByRole('alert')).toHaveText(
    'Enter a URL, or the path of an item of this site',
  );
});

test('Teaser block resets to the current texts of its target', async ({
  page,
}) => {
  await login(page);
  // The teaser keeps what it read of its target when it was picked.
  await setupTeaserBlockPage(page, {
    href: [
      {
        '@id': `/${TARGET_ID}`,
        '@type': 'Document',
        title: 'Outdated title',
        description: 'Outdated description',
      },
    ],
    title: 'Outdated title',
    description: 'Outdated description',
  });

  await page.getByText('Outdated title').click();
  // The setup closes the sidebar: open it again on the teaser's settings.
  await page
    .locator('#toolbar')
    .getByRole('button', { name: 'Settings' })
    .click();
  await page
    .locator('#sidebar')
    .getByRole('button', { name: 'Reset to target' })
    .click();

  const teaser = page.locator('[data-block-type="teaser"]');
  await expect(teaser.getByText(TARGET_TITLE)).toBeVisible();
  await expect(teaser.getByText(TARGET_DESCRIPTION)).toBeVisible();
  await expect(page.getByText('Outdated title')).toHaveCount(0);
});
