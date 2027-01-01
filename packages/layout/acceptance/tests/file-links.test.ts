import { expect, test } from '../../../tooling/playwright/test';
import { createContent } from '../../../tooling/playwright/content';

test('As a visitor, I can download an event to my calendar', async ({
  page,
}) => {
  await createContent(page, {
    contentType: 'Event',
    contentId: 'winter-party',
    contentTitle: 'Winter party',
    transition: 'publish',
    bodyModifier: (body) => ({
      ...body,
      start: '2027-02-01T10:00:00',
      end: '2027-02-01T12:00:00',
    }),
  });
  await page.goto('/winter-party', { waitUntil: 'networkidle' });

  const link = page.locator('.download-event').getByRole('link');
  await expect(link).toHaveAttribute('href', /\/winter-party\/ics_view$/);
  const download = page.waitForEvent('download');
  await link.click();
  expect((await download).suggestedFilename()).toBe('winter-party.ics');
});

test('As a visitor, I can open a file in the browser', async ({ page }) => {
  const createFile = (filename: string, type: string, content: string) =>
    createContent(page, {
      contentType: 'File',
      contentId: filename,
      contentTitle: filename,
      bodyModifier: (body) => ({
        ...body,
        file: {
          data: Buffer.from(content).toString('base64'),
          encoding: 'base64',
          filename,
          'content-type': type,
        },
      }),
    });
  await createFile('programme.txt', 'text/plain', 'The programme');
  await createFile('drawing.svg', 'image/svg+xml', '<svg/>');

  await page.goto('/programme.txt/@@display-file/file');
  await expect(page.getByText('The programme')).toBeVisible();

  // Plone never shows a file that could run scripts.
  const response = await page.request.get('/drawing.svg/@@display-file/file');
  expect(response.headers()['content-disposition']).toContain('attachment');
});
