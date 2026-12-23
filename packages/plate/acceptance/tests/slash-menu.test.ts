import type { Page } from '@playwright/test';
import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import { getEditorHandle } from '@platejs/playwright';

import { createNativeBlocksPage, openInEditor } from '../fixtures/pages';
import {
  focusBlockStart,
  getValue,
  insertWithSlashMenu,
  nodeText,
  type EditorNode,
} from '../fixtures/editor';

type SlashCase = {
  label: string;
  expect: (block: EditorNode) => void;
};

// Every native block offered by the slash menu of Aurora's editor preset.
const cases: SlashCase[] = [
  { label: 'Heading 2', expect: (b) => expect(b.type).toBe('h2') },
  { label: 'Heading 3', expect: (b) => expect(b.type).toBe('h3') },
  { label: 'Heading 4', expect: (b) => expect(b.type).toBe('h4') },
  { label: 'Heading 5', expect: (b) => expect(b.type).toBe('h5') },
  { label: 'Heading 6', expect: (b) => expect(b.type).toBe('h6') },
  {
    label: 'Bulleted list',
    expect: (b) => expect(b.listStyleType).toBe('disc'),
  },
  {
    label: 'Numbered list',
    expect: (b) => expect(b.listStyleType).toBe('decimal'),
  },
  {
    label: 'To-do list',
    expect: (b) => expect(b.listStyleType).toBe('todo'),
  },
  { label: 'Toggle', expect: (b) => expect(b.type).toBe('toggle') },
  { label: 'Code Block', expect: (b) => expect(b.type).toBe('code_block') },
  {
    label: 'Table',
    expect: (b) => {
      expect(b.type).toBe('table');
      expect(b.children?.length).toBeGreaterThan(0);
    },
  },
  {
    label: 'Blockquote',
    expect: (b) => {
      expect(b.type).toBe('blockquote');
      expect(b.children?.[0]?.type).toBe('p');
    },
  },
  { label: 'Callout', expect: (b) => expect(b.type).toBe('callout') },
  { label: 'Table of contents', expect: (b) => expect(b.type).toBe('toc') },
  {
    label: 'Accordion',
    expect: (b) => {
      expect(b.type).toBe('accordion');
      expect(b.children).toHaveLength(1);
      expect(b.children?.[0]?.type).toBe('accordion_panel');
    },
  },
  {
    label: 'Grid',
    expect: (b) => {
      expect(b.type).toBe('grid');
      expect(b.children).toHaveLength(2);
      expect(b.children?.[0]?.type).toBe('grid_column');
    },
  },
  {
    label: '3 columns',
    expect: (b) => {
      expect(b.type).toBe('column_group');
      expect(b.children).toHaveLength(3);
    },
  },
];

for (const { label, expect: expectBlock } of cases) {
  test(`Slash menu inserts "${label}"`, async ({ page }) => {
    await login(page);
    const pageId = await createNativeBlocksPage(page, [], {
      extra: [{ type: 'p', children: [{ text: '' }] }],
    });
    await openInEditor(page, pageId);
    const editorHandle = await getEditorHandle(page);

    await insertWithSlashMenu(page, editorHandle, 1, label);

    // Most blocks replace the empty paragraph; tables and columns are
    // inserted after it. Check the first block that isn't an empty paragraph.
    const findInserted = async () =>
      (await getValue(page, editorHandle))
        .slice(1)
        .find(
          (node) =>
            node.type !== 'p' || !!node.listStyleType || nodeText(node) !== '',
        );
    await expect.poll(findInserted).toBeTruthy();
    expectBlock((await findInserted())!);

    // The slash trigger text never ends up in the document.
    expect(JSON.stringify(await getValue(page, editorHandle))).not.toContain(
      '"text":"/',
    );
  });
}

test('Slash menu does not offer AI actions in the Aurora preset', async ({
  page,
}) => {
  await login(page);
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [{ type: 'p', children: [{ text: '' }] }],
  });
  await openInEditor(page, pageId);
  const editorHandle = await getEditorHandle(page);

  await focusBlockStart(page, editorHandle, 1);
  await page.keyboard.type('/');

  await expect(
    page.getByRole('option', { name: 'Heading 2', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('option', { name: 'AI' })).toHaveCount(0);
});

for (const label of ['Image', 'Teaser', 'Listing']) {
  test(`Slash menu keeps the selection on an inserted "${label}" block`, async ({
    page,
  }) => {
    await login(page);
    const pageId = await createNativeBlocksPage(page, [], {
      extra: [{ type: 'p', children: [{ text: '' }] }],
    });
    await openInEditor(page, pageId);
    const editorHandle = await getEditorHandle(page);

    await insertWithSlashMenu(page, editorHandle, 1, label);
    await expect
      .poll(async () => (await getValue(page, editorHandle))[1]?.type)
      .toBe('ploneBlock');

    // The caret used to stay at the start of the title: the block's lazy
    // Edit component kept the element out of the DOM when the editor was
    // refocused, and a non-editable element could not hold the caret anyway.
    const inserted = page.locator('[data-slate-editor] > *').nth(1);
    await expect(inserted).toHaveAttribute('data-slate-void', 'true');
    await expect
      .poll(() =>
        inserted.evaluate((block) => {
          const anchor = window.getSelection()?.anchorNode;
          return (
            !!anchor &&
            block.contains(anchor) &&
            block.closest('[data-slate-editor]') === document.activeElement
          );
        }),
      )
      .toBe(true);
    expect(
      await editorHandle.evaluate(
        (editor: any) => editor.selection?.anchor.path[0] ?? null,
      ),
    ).toBe(1);
  });
}

for (const { filter, label } of [
  { filter: 'quote', label: 'Blockquote' },
  { filter: 'ima', label: 'Image' },
]) {
  test(`Slash menu filters its options to "${label}" as you type "${filter}"`, async ({
    page,
  }) => {
    await login(page);
    const pageId = await createNativeBlocksPage(page, [], {
      extra: [{ type: 'p', children: [{ text: '' }] }],
    });
    await openInEditor(page, pageId);
    const editorHandle = await getEditorHandle(page);

    // Open the menu and let it settle before typing, like a person does.
    // From slate-react 0.147, the editor took the DOM selection back from
    // the focused filter input, and the browser dropped every typed key.
    await focusBlockStart(page, editorHandle, 1);
    await page.keyboard.type('/');
    const combobox = page.getByRole('combobox');
    await expect(combobox).toBeFocused();
    await expect(
      page.getByRole('option', { name: 'Heading 2', exact: true }),
    ).toBeVisible();
    // slate-react handles selection changes at most every 100 ms: wait past
    // that, or the keys arrive before the editor takes the selection.
    await page.waitForTimeout(300);

    await page.keyboard.type(filter);
    await expect(combobox).toHaveValue(filter);
    // The name, without the hint of the shortcut.
    await expect(page.getByRole('option')).toHaveCount(1);
    await expect(page.getByRole('option')).toHaveAccessibleName(label);

    await page.keyboard.press('Enter');
    await expect(page.getByRole('combobox')).toHaveCount(0);
    expect(JSON.stringify(await getValue(page, editorHandle))).not.toContain(
      `"text":"/${filter}`,
    );
  });
}

const openSlashMenu = async (page: Page) => {
  await login(page);
  const p = (text: string) => ({ type: 'p', children: [{ text }] });
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [p(''), p('After')],
  });
  await openInEditor(page, pageId);
  const editorHandle = await getEditorHandle(page);
  await focusBlockStart(page, editorHandle, 1);
  await page.keyboard.type('/');
  await expect(page.getByRole('listbox')).toBeVisible();
  return editorHandle;
};

test('Slash menu has the sections of the block chooser', async ({ page }) => {
  await openSlashMenu(page);
  const menu = page.getByRole('listbox');

  await expect(menu.getByRole('group')).toHaveCount(4);
  await expect(menu.getByRole('group').first()).toHaveAccessibleName(
    'Most used',
  );
  for (const name of ['Image', 'Teaser', 'Video', 'Listing', 'Maps']) {
    await expect(
      menu.getByRole('option', { name, exact: true }),
    ).toBeInViewport({ ratio: 1 });
  }
  await expect(menu.locator('[data-more-below]')).toBeVisible();
});

test('Slash menu goes through every block with the arrow keys', async ({
  page,
}) => {
  const editorHandle = await openSlashMenu(page);
  const active = page.locator('[role="option"][data-active-item]');

  // The first of the most used is highlighted, and down doesn't skip the rest.
  await expect(active).toHaveAccessibleName('Text');
  await page.keyboard.press('ArrowUp');
  await expect(active).toHaveAccessibleName('Text');
  for (const name of ['Image', 'Teaser', 'Grid', 'Video', 'Listing', 'Maps']) {
    await page.keyboard.press('ArrowDown');
    await expect(active).toHaveAccessibleName(name);
  }
  await page.keyboard.press('ArrowUp');
  await expect(active).toHaveAccessibleName('Listing');
  await page.keyboard.press('ArrowRight');
  await expect(active).toHaveAccessibleName('Maps');
  await page.keyboard.press('ArrowLeft');
  await expect(active).toHaveAccessibleName('Listing');
  // What a screen reader announces
  await expect(page.getByRole('combobox')).toHaveAttribute(
    'aria-activedescendant',
    (await active.getAttribute('id'))!,
  );
  await page.keyboard.press('Enter');

  await expect
    .poll(async () => (await getValue(page, editorHandle))[1])
    .toMatchObject({ type: 'ploneBlock', '@type': 'listing' });
});

for (const [name, type] of [
  ['Table', 'table'],
  ['Accordion', 'accordion'],
  ['Grid', 'grid'],
  ['3 columns', 'column_group'],
]) {
  test(`Slash menu leaves no empty line above "${name}"`, async ({ page }) => {
    const editorHandle = await openSlashMenu(page);
    await page.getByRole('option', { name, exact: true }).click();

    await expect
      .poll(async () =>
        (await getValue(page, editorHandle)).map((block) => block.type),
      )
      .toEqual(['title', type, 'p']);

    // The text goes into the new block, and not into the ones around it.
    await page.keyboard.type('Typed');
    await expect
      .poll(async () =>
        (await getValue(page, editorHandle)).map((block) =>
          JSON.stringify(block).includes('"Typed"'),
        ),
      )
      .toEqual([false, true, false]);
  });
}

test('Slash menu puts the caret in the quote it inserts', async ({ page }) => {
  const editorHandle = await openSlashMenu(page);
  await page.keyboard.type('quote');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-slate-editor] blockquote')).toBeVisible();
  await page.keyboard.type('Quoted');

  await expect
    .poll(async () => (await getValue(page, editorHandle))[1])
    .toMatchObject({
      type: 'blockquote',
      children: [{ type: 'p', children: [{ text: 'Quoted' }] }],
    });
});

test('Slash menu puts the text blocks first while filtering', async ({
  page,
}) => {
  const editorHandle = await openSlashMenu(page);
  await page.keyboard.type('table');
  await expect(page.getByRole('option')).toHaveText([
    'Table',
    'Table of contents',
  ]);
  await page.keyboard.press('Enter');

  await expect
    .poll(async () =>
      (await getValue(page, editorHandle)).map(({ type }) => type),
    )
    .toContain('table');
});

test('Slash menu moves the blocks below as one goes in', async ({ page }) => {
  await openSlashMenu(page);
  const after = page.locator('[data-slate-editor] > .slate-p', {
    hasText: 'After',
  });
  await after.evaluate((element) => {
    const animate = element.animate.bind(element);
    element.animate = (keyframes, options) => {
      element.setAttribute('data-test-moved', '');
      return animate(keyframes, options);
    };
  });
  await page.getByRole('option', { name: 'Image', exact: true }).click();

  await expect(after).toHaveAttribute('data-test-moved', '');
});
