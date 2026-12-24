import { expect, test } from '../../../tooling/playwright/test';
import { PLONE_BLOCK_TYPE } from '@plone/helpers';
import { login } from '../../../tooling/playwright/login';
import { createContent } from '../../../tooling/playwright/content';
import { waitForPlateEditorReady } from '../../../tooling/playwright/plate';

const PAGE_ID = 'video-block-edit-page';
const VIDEO_URL = 'https://www.youtube.com/watch?v=KqjeO_ekW3g';
const PLAYER_URL = 'https://www.youtube.com/embed/KqjeO_ekW3g';

test('Video block takes the URL of a video in its placeholder', async ({
  page,
}) => {
  await page.route('https://www.youtube.com/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  );
  await login(page);
  await createContent(page, {
    contentType: 'Document',
    contentId: PAGE_ID,
    contentTitle: 'Video block edit page',
    transition: 'publish',
    bodyModifier: (body) => ({
      ...body,
      blocks: {
        main: {
          '@type': 'plate',
          value: [
            { type: 'title', children: [{ text: 'Video block edit page' }] },
            {
              type: PLONE_BLOCK_TYPE,
              '@type': 'video',
              children: [{ text: '' }],
            },
            { type: 'p', children: [{ text: 'Text after the video' }] },
          ],
        },
      },
      blocks_layout: { items: [] },
    }),
  });
  await page.goto(`/@@edit/${PAGE_ID}`);
  await waitForPlateEditorReady(page);

  const placeholder = page.getByRole('group', { name: 'Add a video' });
  await expect(placeholder.getByText('Add your video')).toBeVisible();

  // Typed, so the keys go through the editor around the field.
  const input = placeholder.getByRole('textbox', { name: 'Video URL' });
  await input.click();
  await page.keyboard.type('https://plone.org');
  await page.keyboard.press('Enter');
  await expect(placeholder.getByRole('alert')).toBeVisible();

  await input.fill(VIDEO_URL);
  await placeholder.getByRole('button', { name: 'Use this video URL' }).click();

  await expect(placeholder).toHaveCount(0);
  await expect(page.locator('.block-video__figure iframe')).toHaveAttribute(
    'src',
    PLAYER_URL,
  );
  await expect(page.getByText('Text after the video')).toBeVisible();

  // The settings change it, without adding the block again.
  const sidebar = page.getByRole('complementary', { name: 'Sidebar' });
  const field = sidebar.getByLabel('Video URL');
  await expect(field).toHaveValue(VIDEO_URL);
  await field.fill('https://youtu.be/n837R4emhns');
  await field.blur();
  await expect(page.locator('.block-video__figure iframe')).toHaveAttribute(
    'src',
    'https://www.youtube.com/embed/n837R4emhns',
  );
});
