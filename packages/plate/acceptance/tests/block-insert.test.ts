import type { Locator, Page } from '@playwright/test';

import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import { getEditorHandle } from '@platejs/playwright';

import {
  getValue,
  nodeText,
  type EditorHandle,
  type EditorNode,
} from '../fixtures/editor';
import { createNativeBlocksPage, openInEditor } from '../fixtures/pages';

// The insert points of the top level of the page: a line with a + in the
// middle of the gap between two blocks, and one at the end of the page.

const paragraph = (text: string) => ({ type: 'p', children: [{ text }] });

const kind = (block: EditorNode) =>
  block.type === 'ploneBlock' ? String(block['@type']) : String(block.type);

/** The circle of an insert point's +: it's the part that shows and hides. */
const circle = (insertPoint: Locator) => insertPoint.locator('button > span');

const summary = async (page: Page, editorHandle: EditorHandle) =>
  (await getValue(page, editorHandle)).map(
    (block) => `${kind(block)}:${nodeText(block)}`,
  );

async function openPage(page: Page) {
  await login(page);
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [paragraph('First'), paragraph('Second'), paragraph('')],
  });
  await openInEditor(page, pageId);
  return getEditorHandle(page);
}

test('inserts a block between two blocks', async ({ page }) => {
  const editorHandle = await openPage(page);
  const insertPoint = page.locator('[data-block-insert="2"]');

  await insertPoint.hover();
  await page
    .getByRole('button', { name: 'Insert a block between block 1 and 2' })
    .click();
  await page.getByRole('option', { name: 'Image', exact: true }).click();

  await expect
    .poll(async () =>
      (await getValue(page, editorHandle)).map((block) => kind(block)),
    )
    .toEqual(['title', 'p', 'image', 'p', 'p']);
});

test('puts the caret in the quote it inserts', async ({ page }) => {
  const editorHandle = await openPage(page);
  const insertPoint = page.locator('[data-block-insert="2"]');
  await insertPoint.hover();
  await insertPoint.getByRole('button').click();
  await page.getByRole('option', { name: 'Blockquote', exact: true }).click();
  await expect(page.locator('[data-slate-editor]').first()).toBeFocused();
  await page.keyboard.type('Quoted');

  await expect
    .poll(async () => (await getValue(page, editorHandle)).slice(1, 4))
    .toMatchObject([
      paragraph('First'),
      { type: 'blockquote', children: [paragraph('Quoted')] },
      paragraph('Second'),
    ]);
});

test('opens the settings of the grid it inserts', async ({ page }) => {
  await openPage(page);
  const insertPoint = page.locator('[data-block-insert="2"]');
  await insertPoint.hover();
  await insertPoint.getByRole('button').click();
  await page.getByRole('option', { name: 'Grid', exact: true }).click();

  await expect(
    page
      .getByRole('complementary', { name: 'Sidebar' })
      .getByRole('heading', { name: 'Grid', exact: true }),
  ).toBeVisible();
});

test('changes nothing in the page until a block is chosen', async ({
  page,
}) => {
  const editorHandle = await openPage(page);
  const before = await getValue(page, editorHandle);

  await page.locator('[data-block-insert="1"]').hover();
  await page
    .getByRole('button', { name: 'Insert a block at the top of the page' })
    .click();
  const filter = page.getByPlaceholder('Filter blocks');
  await expect(filter).toBeFocused();
  expect(await getValue(page, editorHandle)).toEqual(before);

  await page.keyboard.press('Escape');
  await expect(filter).toHaveCount(0);
  expect(await getValue(page, editorHandle)).toEqual(before);
});

test('chooses a block with the keyboard, and undoes it in one step', async ({
  page,
}) => {
  const editorHandle = await openPage(page);
  const before = await summary(page, editorHandle);

  await page.locator('[data-block-insert="2"]').hover();
  await page
    .getByRole('button', { name: 'Insert a block between block 1 and 2' })
    .click();
  await expect(page.getByText('Most used')).toBeVisible();
  // The filter's text doesn't reach the page, nor do its keys.
  await page.keyboard.type('heading');
  await expect(page.getByText('Matching blocks')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');

  // From "Heading 2" to 3 and 4, in the order of the list. The selection is in
  // the new block, ready to type.
  await expect(page.locator('[data-slate-editor]').first()).toBeFocused();
  await page.keyboard.type('New');
  await expect
    .poll(() => summary(page, editorHandle))
    .toEqual(['title:Native blocks', 'p:First', 'h4:New', 'p:Second', 'p:']);

  await page.keyboard.press('ControlOrMeta+z');
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => summary(page, editorHandle)).toEqual(before);
});

test('leaves no empty line around a table', async ({ page }) => {
  const editorHandle = await openPage(page);

  await page.locator('[data-block-insert="2"]').hover();
  await page
    .getByRole('button', { name: 'Insert a block between block 1 and 2' })
    .click();
  await page.getByRole('option', { name: 'Table', exact: true }).click();

  await expect
    .poll(async () =>
      (await getValue(page, editorHandle)).map((block) => kind(block)),
    )
    .toEqual(['title', 'p', 'table', 'p', 'p']);
});

test('adds a block at the end in the empty last block', async ({ page }) => {
  const editorHandle = await openPage(page);

  await page
    .getByRole('button', { name: 'Add a block at the end of the page' })
    .click();
  await page.getByRole('option', { name: 'Image', exact: true }).click();

  // The empty block at the end becomes the image, and a new empty one
  // follows it.
  await expect
    .poll(async () =>
      (await getValue(page, editorHandle)).map((block) => kind(block)),
    )
    .toEqual(['title', 'p', 'p', 'image', 'p']);
});

test('shows an insert point without moving the blocks', async ({ page }) => {
  await openPage(page);
  const second = page.getByText('Second', { exact: true });
  const before = await second.boundingBox();

  const insertPoint = page.locator('[data-block-insert="2"]');
  await expect(circle(insertPoint)).toHaveCSS('opacity', '0');
  // Over the gap, away from the button.
  await insertPoint.hover({ position: { x: 8, y: 4 } });
  await expect(circle(insertPoint)).toHaveCSS('opacity', '1');

  expect(await second.boundingBox()).toEqual(before);
});

test('inserts a block between two blocks of a grid column', async ({
  page,
}) => {
  await login(page);
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [
      {
        type: 'grid',
        id: 'grid-insert',
        children: [
          {
            type: 'grid_column',
            id: 'grid-insert-left',
            size: 1,
            children: [paragraph('Left'), paragraph('Below')],
          },
          {
            type: 'grid_column',
            id: 'grid-insert-right',
            size: 1,
            children: [paragraph('Right')],
          },
        ],
      },
      paragraph(''),
    ],
  });
  await openInEditor(page, pageId);
  const editorHandle = await getEditorHandle(page);

  const insertPoint = page
    .getByRole('group', { name: 'Column 1 of 2' })
    .locator('[data-block-insert="column:1"]');
  await insertPoint.hover({ position: { x: 8, y: 4 } });
  await insertPoint
    .getByRole('button', { name: 'Insert a block between block 1 and 2' })
    .click();
  await page.getByRole('option', { name: 'Heading 2', exact: true }).click();

  await expect
    .poll(async () => {
      const grid = (await getValue(page, editorHandle))[1];
      return (grid.children as EditorNode[]).map((column) =>
        (column.children as EditorNode[]).map((block) => kind(block)),
      );
    })
    .toEqual([['p', 'h2', 'p'], ['p']]);
});

test('shows every insert point at the same width, in the gap', async ({
  page,
}) => {
  await login(page);
  const pageId = await createNativeBlocksPage(
    page,
    ['headings', 'table', 'blockquote', 'callout', 'hr', 'grid'],
    {
      extra: [
        {
          type: 'p',
          indent: 1,
          listStyleType: 'disc',
          children: [{ text: 'Item' }],
        },
        paragraph(''),
      ],
    },
  );
  await openInEditor(page, pageId);
  await expect(page.locator('[data-block-insert="end"]')).toBeVisible();

  const points = await page
    .locator('[data-block-insert]:not([data-block-insert^="column"])')
    .evaluateAll((elements) =>
      elements.map((element) => {
        const { left, width, top } = element.getBoundingClientRect();
        // The block's own content, without the gap after it.
        const block = element.parentElement!;
        const gapTop =
          block.getBoundingClientRect().bottom -
          parseFloat(getComputedStyle(block).paddingBottom);
        return {
          type: block.dataset.blockType,
          left,
          width,
          inGap:
            (element as HTMLElement).dataset.blockInsert === 'end' ||
            top >= gapTop - 1,
        };
      }),
    );

  expect(points.length).toBeGreaterThan(8);
  for (const point of points) {
    expect(point.left).toBeCloseTo(points[0].left, 0);
    expect(point.width).toBeCloseTo(points[0].width, 0);
  }
  // The separator has no gap: its insert point lies over its own room. The
  // last one is under all the blocks.
  expect(
    points.filter((point) => !point.inGap).map((point) => point.type),
  ).toEqual(['hr']);
});

for (const block of ['Text', 'Image']) {
  test(`inserts ${block} between two blocks, right below the line`, async ({
    page,
  }) => {
    await openPage(page);
    const insertPoint = page.locator('[data-block-insert="2"]');
    await insertPoint.hover();
    const line = (await insertPoint.boundingBox())!;
    const lineY = line.y + line.height / 2;
    await insertPoint.getByRole('button').click();
    await page.getByRole('option', { name: block, exact: true }).click();
    await expect(page.locator('[data-slate-editor]').first()).toBeFocused();
    await page.waitForFunction(() =>
      document.getAnimations().every((a) => a.playState !== 'running'),
    );

    // The third block, after the title and "First".
    const { y } = (await page
      .locator('[data-slate-editor] > [data-slate-node="element"] >> nth=2')
      .boundingBox())!;
    expect(y - lineY).toBeGreaterThan(0);
    expect(y - lineY).toBeLessThan(24);
  });
}

/** The insert points that show, by their place. */
const shownInsertPoints = (page: Page) =>
  page
    .locator('[data-block-insert]')
    .evaluateAll((points) =>
      points
        .filter(
          (point) =>
            getComputedStyle(point.querySelector('button > span')!).opacity !==
            '0',
        )
        .map((point) => (point as HTMLElement).dataset.blockInsert),
    );

test('shows only the last insert point as blocks are added with Enter', async ({
  page,
}) => {
  await openPage(page);
  const end = page.locator('[data-block-insert="end"]');
  await expect.poll(() => shownInsertPoints(page)).toEqual(['end']);

  // In the middle of the page.
  await page.getByText('First', { exact: true }).click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.mouse.move(0, 0);
  await expect.poll(() => shownInsertPoints(page)).toEqual(['end']);

  // At the end: it stays under the last block, empty or not.
  await page
    .locator('[data-slate-editor] > [data-slate-node="element"]')
    .last()
    .click();
  const before = (await end.boundingBox())!;
  await page.keyboard.press('Enter');
  await page.mouse.move(0, 0);
  await expect.poll(() => shownInsertPoints(page)).toEqual(['end']);
  await expect
    .poll(async () => (await end.boundingBox())!.y)
    .toBeGreaterThan(before.y);
});

test('shows the Plone blocks without scrolling, and that there is more', async ({
  page,
}) => {
  await openPage(page);
  await page.locator('[data-block-insert="end"]').getByRole('button').click();

  for (const name of ['Image', 'Teaser', 'Video', 'Listing', 'Maps']) {
    await expect(
      page.getByRole('option', { name, exact: true }),
    ).toBeInViewport({ ratio: 1 });
  }

  const list = page.getByRole('listbox');
  // The list is as wide as the row of the filter, above it. The chooser may
  // still be growing: these widths don't include its scale.
  const widths = await list.evaluate((element) => [
    element.querySelector<HTMLElement>('[role="group"]')!.offsetWidth,
    (element.previousElementSibling as HTMLElement).offsetWidth,
  ]);
  expect(widths[0]).toBe(widths[1]);
  const last = page.getByRole('option').last();
  await expect(last).not.toBeInViewport();
  await expect(list).toHaveAttribute('data-more-below');
  await last.scrollIntoViewIfNeeded();
  await list.evaluate((element) => element.scrollTo(0, element.scrollHeight));
  await expect(list).not.toHaveAttribute('data-more-below');
});

test('moves the last insert point down as a block goes in', async ({
  page,
}) => {
  await openPage(page);
  const end = page.locator('[data-block-insert="end"]');
  await end.evaluate((element) => {
    const animate = element.animate.bind(element);
    element.animate = (keyframes, options) => {
      element.setAttribute('data-test-moved', '');
      return animate(keyframes, options);
    };
  });
  await end.getByRole('button').click();
  await page.getByRole('option', { name: 'Heading 2', exact: true }).click();

  // It's the same one, moved, and not another in its place.
  await expect(end).toHaveAttribute('data-test-moved', '');
});

test('replaces an empty line between two blocks', async ({ page }) => {
  await login(page);
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [paragraph('First'), paragraph(''), paragraph('Second')],
  });
  await openInEditor(page, pageId);
  const editorHandle = await getEditorHandle(page);

  await page.locator('[data-block-insert="2"]').hover();
  await page
    .getByRole('button', { name: 'Insert a block between block 1 and 2' })
    .click();
  await page.getByRole('option', { name: 'Image', exact: true }).click();

  await expect
    .poll(async () =>
      (await getValue(page, editorHandle)).map((block) => kind(block)),
    )
    .toEqual(['title', 'p', 'image', 'p']);
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true });

  test('shows the insert points around the selected block only', async ({
    page,
  }) => {
    await openPage(page);
    const insertPoint = page.locator('[data-block-insert="1"]');
    await expect(circle(insertPoint)).toHaveCSS('opacity', '0');
    await expect(insertPoint).toHaveCSS('pointer-events', 'none');

    await page.getByText('First', { exact: true }).tap();
    await expect(circle(insertPoint)).toHaveCSS('opacity', '1');
    await insertPoint.getByRole('button').tap();
    await expect(
      page.getByRole('option', { name: 'Image', exact: true }),
    ).toBeVisible();
  });
});
