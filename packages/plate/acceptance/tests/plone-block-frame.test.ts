import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';

import { createNativeBlocksPage, openInEditor } from '../fixtures/pages';

// The frame of the selected Plone block. In the block model, the gap after a
// block is the block's own bottom padding: the frame goes around the content,
// and leaves the block as it is.

const SVG =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"/>',
  );

const p = (text: string) => ({ type: 'p', children: [{ text }] });
const image = (alt: string, extra = {}) => ({
  type: 'ploneBlock',
  '@type': 'image',
  url: SVG,
  alt,
  ...extra,
  children: [{ text: '' }],
});

const openPage = async (page: Page, block: Record<string, unknown>) => {
  await login(page);
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [p('Before'), block, p('After')],
  });
  await openInEditor(page, pageId);
  const root = page.locator('[data-slate-editor] > .slate-ploneBlock');
  await expect(root.locator('img')).toBeVisible();
  return { root, content: root.locator('.block-inner-container').first() };
};

const measure = (root: Locator) =>
  root.evaluate((element) => {
    const { top, height, width } = element.getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(element).paddingBottom);
    return { top, height, width, gap };
  });

test('frames the content of the selected block, and not its gap', async ({
  page,
}) => {
  const { root, content } = await openPage(page, image('Framed'));
  await expect(content).toHaveCSS('outline-style', 'none');
  const before = await measure(root);
  expect(before.gap).toBeGreaterThan(0);

  await root.locator('img').click();
  await expect(content).toHaveCSS('outline-style', 'solid');
  await expect(root).toHaveCSS('outline-style', 'none');

  // Nothing moves, and the block keeps its gap, below the frame.
  expect(await measure(root)).toEqual(before);
  const frame = (await content.boundingBox())!;
  expect(frame.y).toBeCloseTo(before.top, 0);
  expect(frame.y + frame.height).toBeLessThanOrEqual(
    before.top + before.height - before.gap + 1,
  );
});

test('the frame is as wide as the block', async ({ page }) => {
  const { root, content } = await openPage(page, image('Narrow'));
  await root.evaluate((element) =>
    element.style.setProperty('--block-width', '300px'),
  );
  await root.locator('img').click();

  await expect(content).toHaveCSS('outline-style', 'solid');
  expect((await content.boundingBox())!.width).toBeCloseTo(300, 0);
  expect((await measure(root)).width).toBeGreaterThan(300);
});

test('an image aligned to a side has no frame', async ({ page }) => {
  const { root, content } = await openPage(
    page,
    image('Aligned', { align: 'left', size: 'm' }),
  );
  await expect(root).toHaveAttribute('data-style-align', 'left');
  await root.locator('img').click();

  await expect(content).toHaveClass(/outline-2/);
  await expect(content).toHaveCSS('outline-style', 'none');
});
