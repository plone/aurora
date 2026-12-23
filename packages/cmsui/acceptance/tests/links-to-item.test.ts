import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';

test.setTimeout(45_000);

test('As an editor, I can see the content that links to an item or references it', async ({
  page,
}) => {
  const api = process.env.API_PATH || 'http://127.0.0.1:55001/plone';
  const { token } = await login(page);
  const headers = {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  };
  const suffix = Date.now();
  const create = async (data: Record<string, unknown>) => {
    const response = await page.request.post(api, {
      headers,
      data: { '@type': 'Document', ...data },
    });
    expect(response.ok()).toBeTruthy();
    return response.json();
  };
  const targetId = `links-target-${suffix}`;
  const linkingId = `links-text-${suffix}`;
  const relatedId = `links-related-${suffix}`;

  try {
    const target = await create({ id: targetId, title: 'Linked page' });
    await create({
      id: linkingId,
      title: 'Page with a link',
      blocks: {
        text: {
          '@type': 'slate',
          plaintext: 'A link',
          value: [
            {
              type: 'p',
              children: [
                { text: 'A ' },
                {
                  type: 'link',
                  data: { url: `../resolveuid/${target.UID}` },
                  children: [{ text: 'link' }],
                },
                { text: '' },
              ],
            },
          ],
        },
      },
      blocks_layout: { items: ['text'] },
    });
    await create({
      id: relatedId,
      title: 'Page with a related item',
      relatedItems: [target.UID],
    });

    await page.goto(`/@@links-to-item/${targetId}`, {
      waitUntil: 'networkidle',
    });
    await expect(page).toHaveTitle('Links and references to "Linked page"');
    await expect(
      page
        .getByRole('grid', { name: 'Links in text' })
        .getByRole('link', { name: 'Page with a link' }),
    ).toBeVisible();
    const related = page.getByRole('grid', { name: 'Related items' });
    await expect(
      related.getByRole('gridcell', { name: 'Private' }),
    ).toBeVisible();
    // The keyboard gets to the link of a row with the right arrow.
    await related.getByRole('row').last().focus();
    await page.keyboard.press('ArrowRight');
    await expect(
      related.getByRole('link', { name: 'Page with a related item' }),
    ).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`/${relatedId}$`));

    await page.goBack();
    await page
      .getByRole('navigation', { name: 'Toolbar' })
      .getByRole('link', { name: 'Back' })
      .click();
    await expect(page).toHaveURL(new RegExp(`(?<!links-to-item)/${targetId}$`));
  } finally {
    for (const id of [linkingId, relatedId, targetId]) {
      await page.request.delete(`${api}/${id}`, { headers });
    }
  }
});
