import { expect, test } from '../../../tooling/playwright/test';
import { PLONE_BLOCK_TYPE } from '@plone/helpers';
import { login } from '../../../tooling/playwright/login';
import { createContent } from '../../../tooling/playwright/content';
import { waitForPlateEditorReady } from '../../../tooling/playwright/plate';
import { getEditorHandle, getNodeByPath } from '@platejs/playwright';
import path from 'node:path';

const UPLOAD_FIXTURE_PATH = path.resolve(
  process.cwd(),
  'packages/tooling/playwright/fixtures/halfdome2022.jpg',
);

async function setupImageBlockPage(
  page: Parameters<typeof test>[0]['page'],
  pageId: string,
  imageId: string,
) {
  await createContent(page, {
    contentType: 'Image',
    contentId: imageId,
    contentTitle: 'Half Dome Local',
    image: {
      sourceFilename: 'halfdome2022.jpg',
      filename: 'halfdome2022.jpg',
      'content-type': 'image/jpeg',
    },
  });

  await createContent(page, {
    contentType: 'Document',
    contentId: pageId,
    contentTitle: 'Image block nav page',
    transition: 'publish',
    bodyModifier: (body) => ({
      ...body,
      blocks: {
        main: {
          '@type': 'plate',
          value: [
            {
              type: 'title',
              children: [{ text: 'Image block nav page' }],
            },
            {
              type: 'p',
              children: [{ text: 'Text before image' }],
            },
            {
              type: PLONE_BLOCK_TYPE,
              '@type': 'image',
              children: [{ text: '' }],
            },
            {
              type: 'p',
              children: [{ text: 'Text after image' }],
            },
          ],
        },
      },
      blocks_layout: {
        items: [],
      },
    }),
  });

  await page.goto(`/@@edit/${pageId}`);
  await page.reload();
  await waitForPlateEditorReady(page);
}

test('Image block can select a pre-uploaded local image URL', async ({
  page,
}) => {
  await login(page);
  const imageId = 'halfdome-select-image';
  await setupImageBlockPage(page, 'image-block-select-page', imageId);
  await page
    .locator('#toolbar')
    .getByRole('button', { name: 'Settings' })
    .click();

  await page.getByText('Add your image').click();
  await expect(page.locator('#sidebar form')).toHaveCount(1);

  const urlInput = page.getByPlaceholder('Type a URL…');
  await urlInput.fill(`/${imageId}`);
  await urlInput.press('Enter');

  await expect(
    page.locator(`img[src*="/${imageId}/@@images/image"]`).first(),
  ).toBeVisible();
});

test('Image block selection, arrows, enter, and sidebar lifecycle', async ({
  page,
}) => {
  await login(page);
  const imageId = 'halfdome-keyboard-image';
  await setupImageBlockPage(page, 'image-block-keyboard-page', imageId);
  await page
    .locator('#toolbar')
    .getByRole('button', { name: 'Settings' })
    .click();
  await page.getByText('Add your image').click();
  await expect(page.locator('#sidebar form')).toHaveCount(1);

  const urlInput = page.getByPlaceholder('Type a URL…');
  await urlInput.fill(`/${imageId}`);
  await urlInput.press('Enter');
  const image = page.locator(`img[src*="/${imageId}/@@images/image"]`).first();
  await expect(image).toBeVisible();

  // Enter from selected image should leave image unselected.
  await image.click();
  await page.keyboard.press('Enter');
  await expect(page.locator('#sidebar form')).toHaveCount(0);

  // Select image block and test arrow navigation around it.
  await image.click();
  await expect(page.locator('#sidebar form')).toHaveCount(1);

  // Arrow up from selected image selects previous text block (sidebar unmounts).
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#sidebar form')).toHaveCount(0);

  // Arrow down from previous text selects image block again (sidebar mounts).
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#sidebar form')).toHaveCount(1);

  // Arrow down from selected image selects trailing text (sidebar unmounts).
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#sidebar form')).toHaveCount(0);

  // Click image -> selected/mounted.
  await image.click();
  await expect(page.locator('#sidebar form')).toHaveCount(1);
});

test('Image block saves alt text in block data', async ({ page }) => {
  await login(page);
  const imageId = 'halfdome-alt-image';
  await setupImageBlockPage(page, 'image-block-alt-page', imageId);
  await waitForPlateEditorReady(page);
  const editorHandle = await getEditorHandle(page);
  await page
    .locator('#toolbar')
    .getByRole('button', { name: 'Settings' })
    .click();

  await page.getByText('Add your image').click();
  await expect(page.locator('#sidebar form')).toHaveCount(1);

  const urlInput = page.getByPlaceholder('Type a URL…');
  await urlInput.fill(`/${imageId}`);
  await urlInput.press('Enter');

  const image = page.locator(`img[src*="/${imageId}/@@images/image"]`).first();
  await expect(image).toBeVisible();

  await image.click();
  await expect(page.locator('#sidebar form')).toHaveCount(1);

  const altTextInput = page.getByLabel('Alt text');
  await altTextInput.fill('Half Dome at sunset');

  const imageNodeHandle = await getNodeByPath(page, editorHandle, [2]);
  const imageNode = (await imageNodeHandle.jsonValue()) as Record<
    string,
    unknown
  >;
  expect(imageNode.type).toBe(PLONE_BLOCK_TYPE);
  expect(imageNode['@type']).toBe('image');
  expect(imageNode.alt).toBe('Half Dome at sunset');

  // Deselect and reselect the image block to confirm the value is persisted.
  await page.getByText('Text after image').click();
  await expect(page.locator('#sidebar form')).toHaveCount(0);

  await image.click();
  await expect(page.locator('#sidebar form')).toHaveCount(1);
  await expect(page.getByLabel('Alt text')).toHaveValue('Half Dome at sunset');
});

test('Image block can upload an image using the upload button', async ({
  page,
}) => {
  await login(page);
  await setupImageBlockPage(
    page,
    'image-block-upload-page',
    'halfdome-upload-image',
  );

  // The sidebar starts open: the Settings button of the toolbar would close
  // it, and hide the preview of the uploaded image.
  await page.getByText('Add your image').click();
  await expect(page.locator('#sidebar form')).toHaveCount(1);

  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles(UPLOAD_FIXTURE_PATH);

  await expect(
    page.locator('img[src*="/@@images/image/"]').first(),
  ).toBeVisible();
  await expect(page.getByText('Image upload failed')).toHaveCount(0);
});

test('An image uploaded with the upload button keeps its proportions', async ({
  page,
}) => {
  await login(page);
  await setupImageBlockPage(
    page,
    'image-block-upload-ratio-page',
    'halfdome-upload-ratio-image',
  );

  // The button opens the file chooser, as a click of the user does.
  const fileChooserPromise = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Upload an image' }).click();
  const fileChooser = await fileChooserPromise;
  await fileChooser.setFiles(UPLOAD_FIXTURE_PATH);

  // The image doesn't keep the height of the placeholder it replaces.
  const image = page
    .locator('.block-image__frame img[src*="/@@images/image"]')
    .first();
  await expect(image).toBeVisible();
  await expect
    .poll(() =>
      image.evaluate((img: HTMLImageElement) => {
        if (!img.complete || !img.naturalWidth || !img.clientHeight) return 0;
        const natural = img.naturalWidth / img.naturalHeight;
        const rendered = img.clientWidth / img.clientHeight;
        return Math.round((rendered / natural) * 100) / 100;
      }),
    )
    .toBe(1);
});
