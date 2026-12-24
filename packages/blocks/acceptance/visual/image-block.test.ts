import path from 'node:path';
import type { Page } from '@playwright/test';
import { PLONE_BLOCK_TYPE } from '@plone/helpers';
import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import { createContent } from '../../../tooling/playwright/content';
import { waitForPlateEditorReady } from '../../../tooling/playwright/plate';
import { settle } from '../../../tooling/playwright/visual';

// The image block in its three alignments: floated left and right with text
// and a list wrapping around it, and centered with a link. Covers the image
// block's own layout and its effect on the blocks that follow a floated image.

const PAGE_ID = 'image-block-page';
const IMAGE_ID = 'image-block-image';
const UPLOAD_PAGE_ID = 'image-block-upload-page';
const UPLOAD_FIXTURE_PATH = path.resolve(
  process.cwd(),
  'packages/tooling/playwright/fixtures/halfdome2022.jpg',
);
const TEXT =
  'Half Dome is a granite dome at the eastern end of Yosemite Valley. ' +
  'It is a well-known rock formation in the park, named for its distinct ' +
  'shape. One side is a sheer face while the other three sides are smooth ' +
  'and round, making it appear like a dome cut in half.';

const p = (text: string, props: Record<string, unknown> = {}) => ({
  type: 'p',
  ...props,
  children: [{ text }],
});

const image = (props: Record<string, unknown>) => ({
  type: PLONE_BLOCK_TYPE,
  '@type': 'image',
  url: `/${IMAGE_ID}`,
  ...props,
  children: [{ text: '' }],
});

async function createImagePage(page: Page) {
  await createContent(page, {
    contentType: 'Image',
    contentId: IMAGE_ID,
    contentTitle: 'Half Dome',
    image: {
      sourceFilename: 'halfdome2022.jpg',
      filename: 'halfdome2022.jpg',
      'content-type': 'image/jpeg',
    },
  });
  await createContent(page, {
    contentType: 'Document',
    contentId: PAGE_ID,
    contentTitle: 'Image block',
    transition: 'publish',
    bodyModifier: (body) => ({
      ...body,
      blocks: {
        main: {
          '@type': 'plate',
          value: [
            { type: 'title', children: [{ text: 'Image block' }] },
            image({ align: 'left', size: 'm', blockWidth: 'default' }),
            p(TEXT),
            p('Wrapping list item', { indent: 1, listStyleType: 'disc' }),
            p('Another wrapping item', { indent: 1, listStyleType: 'disc' }),
            p(TEXT),
            image({ align: 'right', size: 's', blockWidth: 'default' }),
            p(TEXT),
            p(TEXT),
            image({
              align: 'center',
              size: 'l',
              blockWidth: 'default',
              href: [{ '@id': 'https://plone.org' }],
            }),
            p(TEXT),
          ],
        },
      },
    }),
  });
}

test('Image block alignments in the public view', async ({ page }) => {
  await createImagePage(page);
  await page.goto(`/${PAGE_ID}`);
  await expect(
    page.locator(`img[src*="/${IMAGE_ID}/@@images/image"]`),
  ).toHaveCount(3);
  await settle(page);

  await expect(page).toHaveScreenshot('image-block-view.png', {
    fullPage: true,
  });
});

test('Image block alignments in the editor, floated image selected', async ({
  page,
}) => {
  await createImagePage(page);
  await login(page);
  await page.goto(`/@@edit/${PAGE_ID}`);
  await waitForPlateEditorReady(page);

  const form = page.locator('#sidebar form');
  await expect(async () => {
    if ((await form.count()) === 0) {
      await page
        .locator(`img[src*="/${IMAGE_ID}/@@images/image"]`)
        .first()
        .click();
    }
    await expect(form).toHaveCount(1);
  }).toPass();
  await page.mouse.move(0, 0);
  await settle(page);

  await expect(page.locator('[data-slate-editor]')).toHaveScreenshot(
    'image-block-edit.png',
  );
});

test('Image block uploaded in the editor', async ({ page }) => {
  // An uploaded image has no stored scales, so no width and height: it keeps
  // its proportions anyway, and doesn't take the placeholder's height.
  await login(page);
  await createContent(page, {
    contentType: 'Document',
    contentId: UPLOAD_PAGE_ID,
    contentTitle: 'Image upload',
    bodyModifier: (body) => ({
      ...body,
      blocks: {
        main: {
          '@type': 'plate',
          value: [
            { type: 'title', children: [{ text: 'Image upload' }] },
            p('Text before the image.'),
            {
              type: PLONE_BLOCK_TYPE,
              '@type': 'image',
              children: [{ text: '' }],
            },
            p('Text after the image.'),
          ],
        },
      },
    }),
  });
  await page.goto(`/@@edit/${UPLOAD_PAGE_ID}`);
  await waitForPlateEditorReady(page);

  const fileChooserPromise = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Upload an image' }).click();
  await (await fileChooserPromise).setFiles(UPLOAD_FIXTURE_PATH);

  const image = page.locator('.block-image__frame img');
  await expect(image).toBeVisible();
  await expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.complete))
    .toBe(true);
  await page.mouse.move(0, 0);
  await settle(page);

  await expect(page.locator('[data-slate-editor]')).toHaveScreenshot(
    'image-block-upload-edit.png',
  );
});
