import type { Locator, Page } from '@playwright/test';
import { getEditorHandle } from '@platejs/playwright';

import { createContent } from '../../../tooling/playwright/content';
import { login } from '../../../tooling/playwright/login';
import { selectPlateEditorPoint } from '../../../tooling/playwright/plate';
import { expect, test } from '../../../tooling/playwright/test';
import {
  getStoredValue,
  openInEditor,
  openInView,
  savePage,
} from '../fixtures/pages';

// A page as Volto stores it, without a `main` region.

const slate = (text: string, type = 'p') => ({
  '@type': 'slate',
  plaintext: text,
  value: [{ type, children: [{ text }] }],
});
const cell = (text: string, type = 'data') => ({
  key: text,
  type,
  value: [{ type: 'p', children: [{ text }] }],
});
const container = (blocks: Record<string, unknown>) => ({
  blocks,
  blocks_layout: { items: Object.keys(blocks) },
});

const voltoBlocks = container({
  title: { '@type': 'title' },
  description: { '@type': 'description' },
  toc: { '@type': 'toc', title: 'On this page' },
  heading: slate('A heading', 'h2'),
  grid: {
    '@type': 'gridBlock',
    headline: 'Our work',
    ...container({
      left: slate('Left column'),
      right: slate('Right column'),
    }),
  },
  accordion: {
    '@type': 'accordion',
    collapsed: false,
    data: container({
      one: {
        title: 'First panel',
        ...container({ textOne: slate('First answer') }),
      },
      two: {
        title: 'Second panel',
        ...container({ textTwo: slate('Second answer') }),
      },
    }),
  },
  table: {
    '@type': 'slateTable',
    table: {
      rows: [
        { key: 'r1', cells: [cell('Name', 'header'), cell('City', 'header')] },
        { key: 'r2', cells: [cell('Ada'), cell('London')] },
      ],
    },
  },
  unknown: { '@type': 'notInstalled', headline: 'Find it', facets: [] },
  last: slate('The end'),
});

const createVoltoPage = async (page: Page, blocks = voltoBlocks) => {
  const pageId = `volto-page-${Date.now()}`;
  await createContent(page, {
    contentType: 'Document',
    contentId: pageId,
    contentTitle: 'A Volto page',
    contentDescription: 'What the page is about',
    transition: 'publish',
    bodyModifier: (body) => ({ ...body, ...blocks }),
  });
  return pageId;
};

test('the blocks of a Volto page show in the published view', async ({
  page,
}) => {
  const pageId = await createVoltoPage(page);
  await openInView(page, pageId);
  const content = page.locator('[data-slate-editor]').first();

  await expect(content.getByText('What the page is about')).toBeVisible();
  await expect(content.getByText('On this page')).toBeVisible();

  await expect(
    content.getByRole('heading', { name: 'Our work' }),
  ).toBeVisible();
  await expect(content.locator('.block-grid__column')).toHaveText([
    /Left column/,
    /Right column/,
  ]);

  await expect(content.getByText('First answer')).toBeVisible();
  await expect(content.getByText('Second answer')).toBeHidden();
  await content.getByRole('button', { name: 'Second panel' }).click();
  await expect(content.getByText('Second answer')).toBeVisible();

  await expect(
    content.getByRole('columnheader', { name: 'City' }),
  ).toBeVisible();
  await expect(content.getByRole('cell', { name: 'London' })).toBeVisible();

  // Visitors see nothing of the block that isn't registered.
  await expect(content.getByText(/notInstalled|Find it/)).toHaveCount(0);
  await expect(content.getByText('The end')).toBeVisible();
});

const expectTocToWork = async (page: Page) => {
  const highlight = page.locator('.block-toc__highlight');
  // The entries do nothing until the page is interactive.
  await expect(async () => {
    await page.getByRole('button', { name: 'A heading' }).click();
    await expect(highlight).toBeAttached({ timeout: 500 });
  }).toPass();
};

test('the table of contents of a Volto page leads to its headings', async ({
  page,
}) => {
  const pageId = await createVoltoPage(page);
  await openInView(page, pageId);

  await expectTocToWork(page);
});

test('the table of contents works in a page with a search block', async ({
  page,
}) => {
  const pageId = await createVoltoPage(
    page,
    container({
      title: { '@type': 'title' },
      toc: { '@type': 'toc', title: 'On this page' },
      heading: slate('A heading', 'h2'),
      search: { '@type': 'search', headline: 'Find it', facets: [] },
    }),
  );
  await openInView(page, pageId);

  await expectTocToWork(page);
  // The highlight stays, and the search block doesn't change the address.
  await expect(page.getByRole('search', { name: 'Find it' })).toBeVisible();
  await expect(page.locator('.block-toc__highlight')).toBeAttached();
  expect(new URL(page.url()).search).toBe('');
});

test('saving a Volto page keeps its blocks', async ({ page }) => {
  await login(page);
  const pageId = await createVoltoPage(page);
  await openInEditor(page, pageId);

  await expect(
    page.getByRole('group', { name: 'Unknown block: notInstalled' }),
  ).toBeVisible();

  await page.locator('[data-slate-editor]').getByText('The end').click();
  // Slate reads the click a moment later, which can undo an `End` key press.
  await selectPlateEditorPoint(page, await getEditorHandle(page), {
    path: [9, 0],
    offset: 'The end'.length,
  });
  await page.keyboard.type(' of it');
  await savePage(page);

  const value = await getStoredValue(page, pageId);
  expect(value.map(({ type }) => type)).toEqual([
    'title',
    'p',
    'p',
    'toc',
    'h2',
    'grid',
    'accordion',
    'table',
    'ploneBlock',
    'p',
  ]);
  expect(value[5]).toMatchObject({
    headline: 'Our work',
    children: [
      { children: [{ children: [{ text: 'Left column' }] }] },
      { children: [{ children: [{ text: 'Right column' }] }] },
    ],
  });
  expect(value[6]).toMatchObject({
    children: [{ startOpen: true }, { startOpen: false }],
  });
  expect(value[8]).toMatchObject({
    '@type': 'notInstalled',
    headline: 'Find it',
    facets: [],
  });
  expect(value[9]).toMatchObject({ children: [{ text: 'The end of it' }] });
});

test('the text blocks of a Volto page keep their theme', async ({ page }) => {
  await login(page);
  const li = (text: string) => ({ type: 'li', children: [{ text }] });
  const pageId = await createVoltoPage(
    page,
    container({
      title: { '@type': 'title' },
      plain: slate('Plain text'),
      grey: { ...slate('Grey text'), theme: 'grey' },
      list: {
        '@type': 'slate',
        theme: 'grey',
        value: [{ type: 'ul', children: [li('Grey one'), li('Grey two')] }],
      },
    }),
  );
  await openInView(page, pageId);

  const block = (text: string) => page.locator('.slate-p', { hasText: text });
  await expect(block('Plain text')).not.toHaveAttribute('data-surface');
  for (const text of ['Grey text', 'Grey one', 'Grey two']) {
    await expect(block(text)).toHaveAttribute('data-style-theme', 'grey');
    await expect(block(text)).toHaveAttribute('data-surface', 'block');
  }

  await openInEditor(page, pageId);
  await page.locator('[data-slate-editor]').getByText('Plain text').click();
  await page.keyboard.press('End');
  await page.keyboard.type(' edited');
  await savePage(page);

  const value = await getStoredValue(page, pageId);
  expect(value.slice(2)).toMatchObject([
    { theme: 'grey', children: [{ text: 'Grey text' }] },
    { theme: 'grey', children: [{ text: 'Grey one' }] },
    { theme: 'grey', children: [{ text: 'Grey two' }] },
  ]);
});

test('the other blocks of a Volto page keep their theme, titles included', async ({
  page,
}) => {
  const pageId = await createVoltoPage(
    page,
    container({
      title: { '@type': 'title' },
      plain: slate('Plain text'),
      toc: { '@type': 'toc', title: 'On this page', theme: 'grey' },
      more: slate('More plain text'),
      accordion: {
        '@type': 'accordion',
        headline: 'Questions',
        theme: 'grey',
        data: container({
          one: { title: 'Panel', ...container({ text: slate('Answer') }) },
        }),
      },
      last: slate('Last plain text'),
      description: { '@type': 'description', theme: 'grey' },
      code: {
        '@type': 'codeBlock',
        code: 'ls',
        language: 'bash',
        caption_title: 'List files',
        theme: 'grey',
      },
    }),
  );
  await openInView(page, pageId);

  const blocks = page.locator('.slate-editor > [data-slate-node="element"]');
  // Each title is in the band of its block: no change of theme between them.
  await expect
    .poll(() =>
      blocks.evaluateAll((elements) =>
        elements
          .filter((element) => element.getAttribute('data-surface') === 'block')
          .map((element) => [
            element.className.match(
              /slate-(p|toc|h2|accordion|code_block)\b/,
            )?.[1],
            element.getAttribute('data-theme-previous'),
            element.getAttribute('data-theme-next'),
          ]),
      ),
    )
    .toEqual([
      ['p', 'different', 'same'],
      ['toc', 'same', 'different'],
      ['h2', 'different', 'same'],
      ['accordion', 'same', 'different'],
      ['p', 'different', 'same'],
      ['code_block', 'same', 'same'],
      // The end of the page counts as a change.
      ['p', 'same', 'different'],
    ]);
});

test('an image of a Volto page keeps its width, alignment and size', async ({
  page,
}) => {
  await login(page);
  const url =
    'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400"/>';
  const styles = {
    'blockWidth:noprefix': 'narrow',
    'align:noprefix': 'left',
    'size:noprefix': 'm',
  };
  const pageId = await createVoltoPage(
    page,
    container({
      title: { '@type': 'title' },
      plain: slate('Plain text'),
      image: { '@type': 'image', url, alt: 'Floating', styles },
      // As volto-light-theme stored it before version 8.
      layout: {
        '@type': 'image',
        url,
        alt: 'Layout width',
        styles: {
          'blockWidth:noprefix': {
            '--block-width': 'var(--layout-container-width)',
          },
        },
      },
      grid: {
        '@type': 'gridBlock',
        ...container({
          inner: { '@type': 'image', url, alt: 'In a grid', styles },
        }),
      },
      accordion: {
        '@type': 'accordion',
        collapsed: false,
        data: container({
          one: {
            title: 'Panel',
            ...container({
              panelText: slate('In a panel'),
              panelImage: { '@type': 'image', url, alt: 'In a panel', styles },
            }),
          },
        }),
      },
    }),
  );
  await openInView(page, pageId);

  const image = page.locator('.block-image').first();
  await expect(image).toHaveAttribute('data-style-block-width', 'narrow');
  await expect(image).toHaveAttribute('data-style-align', 'left');
  await expect(image).toHaveAttribute('data-style-size', 'm');

  await expect(page.locator('.block-image').nth(1)).toHaveAttribute(
    'data-style-block-width',
    'layout',
  );

  // Inside a container, an image fills the room whatever it stores.
  const getWidth = (locator: Locator) =>
    locator.evaluate((element) =>
      Math.round(element.getBoundingClientRect().width),
    );
  const expectFilledContainers = async () => {
    const narrow = await getWidth(page.getByText('Plain text'));
    for (const name of ['.block-grid__column', '.block-accordion__content']) {
      const inner = page.locator(`${name} .block-image`);
      const width = await getWidth(inner);
      expect(width).toBeGreaterThan(narrow);
      expect(await getWidth(inner.locator('.block-image__frame'))).toBe(width);
    }
  };
  await expectFilledContainers();

  await openInEditor(page, pageId);
  await expectFilledContainers();
  await page.locator('[data-slate-editor]').getByText('Plain text').click();
  await page.keyboard.press('End');
  await page.keyboard.type(' edited');
  await savePage(page);

  const value = await getStoredValue(page, pageId);
  const converted = { blockWidth: 'narrow', align: 'left', size: 'm' };
  expect(value[2]).toMatchObject(converted);
});
