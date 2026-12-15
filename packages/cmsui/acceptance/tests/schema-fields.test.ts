import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import { createContent } from '../../../tooling/playwright/content';
import {
  acceptanceApiURL,
  acceptanceAuthorization,
} from '../../../tooling/playwright/backend';

const API = acceptanceApiURL();

test('The edit form shows the related items a page already has', async ({
  page,
  request,
}) => {
  await login(page);
  await createContent(page, {
    contentType: 'Document',
    contentId: 'related-target',
    contentTitle: 'Related target',
  });
  const target = await (
    await request.get(`${API}/related-target`, {
      headers: {
        Accept: 'application/json',
        Authorization: await acceptanceAuthorization(
          request,
          API,
          'admin',
          'secret',
        ),
      },
    })
  ).json();
  await createContent(page, {
    contentType: 'Document',
    contentId: 'related-source',
    contentTitle: 'Related source',
    bodyModifier: (body) => ({ ...body, relatedItems: [target.UID] }),
  });

  await page.goto('/@@edit/related-source', { waitUntil: 'networkidle' });
  await page.getByRole('tab', { name: 'Metadata' }).click();
  await page.getByRole('tab', { name: 'Categorization' }).click();

  // The object browser starts from the field's value.
  await expect(page.getByRole('row', { name: 'Related target' })).toBeVisible();
});

test('Saving the edit form stores the changed metadata', async ({
  page,
  request,
}) => {
  await login(page);
  await createContent(page, {
    contentType: 'Document',
    contentId: 'metadata-save',
    contentTitle: 'Metadata save',
  });

  await page.goto('/@@edit/metadata-save', { waitUntil: 'networkidle' });
  await page.getByRole('tab', { name: 'Metadata' }).click();
  await page.getByLabel('Summary').fill('A summary typed in the form');

  const saved = page.waitForResponse(
    (response) => response.request().method() === 'PATCH' && response.ok(),
  );
  await page.getByRole('button', { name: 'Save' }).click();
  await saved;

  const content = await (
    await request.get(`${API}/metadata-save`, {
      headers: {
        Accept: 'application/json',
        Authorization: await acceptanceAuthorization(
          request,
          API,
          'admin',
          'secret',
        ),
      },
    })
  ).json();
  expect(content.description).toBe('A summary typed in the form');
  expect(content.title).toBe('Metadata save');
});

test('The preview image is picked like the image of an image block, shown, and saved', async ({
  page,
  request,
}) => {
  await login(page);
  await createContent(page, {
    contentType: 'Image',
    contentId: 'preview-image',
    contentTitle: 'Preview image file',
    image: {
      sourceFilename: 'halfdome2022.jpg',
      filename: 'halfdome2022.jpg',
      'content-type': 'image/jpeg',
    },
  });
  await createContent(page, {
    contentType: 'Document',
    contentId: 'preview-page',
    contentTitle: 'Preview page',
  });

  await page.goto('/@@edit/preview-page', { waitUntil: 'networkidle' });
  await page.getByRole('tab', { name: 'Metadata' }).click();
  await page.getByRole('tab', { name: 'Preview image' }).click();
  const fieldset = page.getByRole('tabpanel', { name: 'Preview image' });
  // A relation can only point to the site's content: no URL to type.
  await expect(fieldset.getByLabel('Image URL')).toHaveCount(0);
  await fieldset
    .getByRole('button', { name: 'Pick an existing image' })
    .click();

  const dialog = page.getByRole('dialog');
  await dialog.getByRole('link', { name: 'Home' }).click();
  await dialog.getByRole('row', { name: /^Preview image file/ }).click();
  const preview = fieldset.locator('img[src*="/preview-image/@@images/image"]');
  await expect(preview).toBeVisible();

  const saved = page.waitForResponse(
    (response) => response.request().method() === 'PATCH',
  );
  await page.getByRole('button', { name: 'Save' }).click();
  expect((await saved).ok()).toBe(true);

  const content = await (
    await request.get(`${API}/preview-page`, {
      headers: {
        Accept: 'application/json',
        Authorization: await acceptanceAuthorization(
          request,
          API,
          'admin',
          'secret',
        ),
      },
    })
  ).json();
  expect(content.preview_image_link['@id']).toMatch(/\/preview-image$/);

  // The edit form shows the stored image.
  await page.goto('/@@edit/preview-page', { waitUntil: 'networkidle' });
  await page.getByRole('tab', { name: 'Metadata' }).click();
  await page.getByRole('tab', { name: 'Preview image' }).click();
  await expect(
    page
      .getByRole('tabpanel', { name: 'Preview image' })
      .locator('img[src*="/preview-image/@@images/image"]'),
  ).toBeVisible();
});
