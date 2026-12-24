import { expect, test } from '../../../tooling/playwright/test';
import { createContent } from '../../../tooling/playwright/content';

test('As a visitor, I can follow the related items of a page', async ({
  page,
}) => {
  const create = async (
    contentId: string,
    contentTitle: string,
    options: Partial<Parameters<typeof createContent>[1]> = {},
  ) => {
    const response = await createContent(page, {
      contentType: 'Document',
      contentId,
      contentTitle,
      transition: 'publish',
      ...options,
    });
    return (await response.json()).UID as string;
  };
  const relatedItems = [
    await create('related-travel', 'Planning your trip'),
    await create('related-draft', 'A draft', { transition: undefined }),
    await create('related-programme', 'Programme', {
      contentType: 'File',
      transition: undefined,
      bodyModifier: (body) => ({
        ...body,
        file: {
          data: Buffer.from('programme').toString('base64'),
          encoding: 'base64',
          filename: 'programme.txt',
          'content-type': 'text/plain',
        },
      }),
    }),
  ];
  await create('related-sprint', 'Winter sprint', {
    bodyModifier: (body) => ({ ...body, relatedItems }),
  });

  await page.goto('/related-sprint', { waitUntil: 'networkidle' });
  const related = page.getByRole('navigation', { name: 'Related items' });
  await expect(related.getByRole('link')).toHaveText([
    'Planning your trip',
    'Programme',
  ]);

  const download = page.waitForEvent('download');
  await related.getByRole('link', { name: 'Programme' }).click();
  expect((await download).suggestedFilename()).toBe('programme.txt');

  await related.getByRole('link', { name: 'Planning your trip' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Planning your trip' }),
  ).toBeVisible();
  await expect(related).toHaveCount(0);
});
