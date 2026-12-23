import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../../../tooling/playwright/test';
import { login } from '../../../tooling/playwright/login';
import {
  selectPlateEditorPoint,
  selectPlateEditorText,
} from '../../../tooling/playwright/plate';
import { getEditorHandle } from '@platejs/playwright';

import { createNativeBlocksPage, openInEditor } from '../fixtures/pages';
import { getBlock, getValue, nodeText } from '../fixtures/editor';

const TEXT = 'Shortcut text';

async function openWithSelection(page: Page) {
  await login(page);
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [{ type: 'p', children: [{ text: TEXT }] }],
  });
  await openInEditor(page, pageId);
  const editorHandle = await getEditorHandle(page);
  await selectPlateEditorText(
    page,
    editorHandle,
    {
      anchor: { path: [1, 0], offset: 0 },
      focus: { path: [1, 0], offset: TEXT.length },
    },
    TEXT,
  );
  return editorHandle;
}

const dialogOf = (page: Page) =>
  page.getByRole('dialog', { name: 'Keyboard shortcuts' });

const marks = [
  { keys: 'ControlOrMeta+b', mark: 'bold' },
  { keys: 'ControlOrMeta+i', mark: 'italic' },
  { keys: 'ControlOrMeta+u', mark: 'underline' },
  { keys: 'ControlOrMeta+Shift+x', mark: 'strikethrough' },
  { keys: 'ControlOrMeta+e', mark: 'code' },
  { keys: 'ControlOrMeta+Shift+h', mark: 'highlight' },
  { keys: 'ControlOrMeta+Comma', mark: 'subscript' },
  { keys: 'ControlOrMeta+Period', mark: 'superscript' },
];

test('The shortcuts of the marks format the selected text', async ({
  page,
}) => {
  const editorHandle = await openWithSelection(page);

  for (const { keys, mark } of marks) {
    await page.keyboard.press(keys);
    await expect
      .poll(async () => (await getBlock(page, editorHandle, 1))?.children?.[0])
      .toEqual({ text: TEXT, [mark]: true });
    await page.keyboard.press(keys);
    await expect
      .poll(async () => (await getBlock(page, editorHandle, 1))?.children?.[0])
      .toEqual({ text: TEXT });
  }
});

test('The shortcuts of the blocks turn the paragraph into them', async ({
  page,
}) => {
  const editorHandle = await openWithSelection(page);
  const type = async () => (await getBlock(page, editorHandle, 1))?.type;

  for (const level of [2, 3, 4, 5, 6]) {
    await page.keyboard.press(`ControlOrMeta+Alt+Digit${level}`);
    await expect.poll(type).toBe(`h${level}`);
  }
  await page.keyboard.press('ControlOrMeta+Alt+Digit0');
  await expect.poll(type).toBe('p');

  await page.keyboard.press('ControlOrMeta+Shift+Period');
  await expect.poll(type).toBe('blockquote');
  await page.keyboard.press('ControlOrMeta+Shift+Period');
  await expect.poll(type).toBe('p');

  await page.keyboard.press('ControlOrMeta+Alt+Digit8');
  await expect.poll(type).toBe('code_block');
});

test('The shortcuts of the lists toggle them', async ({ page }) => {
  const editorHandle = await openWithSelection(page);
  const list = async () =>
    (await getBlock(page, editorHandle, 1))?.listStyleType;

  await page.keyboard.press('ControlOrMeta+Shift+Digit8');
  await expect.poll(list).toBe('disc');
  await page.keyboard.press('ControlOrMeta+Shift+Digit9');
  await expect.poll(list).toBe('todo');
  await page.keyboard.press('ControlOrMeta+Alt+Digit7');
  await expect.poll(list).toBe('decimal');
  await page.keyboard.press('ControlOrMeta+Alt+Digit7');
  await expect.poll(list).toBeUndefined();
});

test('The shortcuts of the lists leave the title as it is', async ({
  page,
}) => {
  const editorHandle = await openWithSelection(page);
  await page.evaluate((editor) => {
    editor.tf.select(editor.api.start([0]));
  }, editorHandle);

  await page.keyboard.press('ControlOrMeta+Shift+Digit8');
  await page.keyboard.type('A');

  await expect
    .poll(async () => nodeText(await getBlock(page, editorHandle, 0)))
    .toMatch(/^A/);
  expect((await getBlock(page, editorHandle, 0))?.listStyleType).toBe(
    undefined,
  );
});

test('The link shortcut opens the link toolbar', async ({ page }) => {
  await openWithSelection(page);

  await page.keyboard.press('ControlOrMeta+k');

  await expect(page.getByPlaceholder(/link/i).first()).toBeVisible();
});

test('The buttons of the toolbar show and announce their shortcuts', async ({
  page,
}) => {
  await openWithSelection(page);
  const toolbar = page.getByLabel('Editor toolbar');
  const isApple = await page.evaluate(() => /Mac/.test(navigator.platform));

  const button = toolbar.getByLabel('Strikethrough', { exact: true });
  await expect(button).toHaveAttribute(
    'aria-keyshortcuts',
    isApple ? 'Meta+Shift+X' : 'Control+Shift+X',
  );
  await button.hover();
  await expect(page.locator('[data-slot="tooltip-content"]')).toContainText(
    isApple ? '⌘⇧X' : 'Ctrl+Shift+X',
  );
});

test('The slash menu shows the shortcuts of its blocks', async ({ page }) => {
  await openWithSelection(page);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await page.keyboard.type('/');

  await expect(
    page
      .getByRole('option', { name: 'Heading 2', exact: true })
      .locator('[data-slot="shortcut-hint"]'),
  ).toHaveText(/^(⌘⌥2|Ctrl\+Alt\+2)$/);
});

test('A shortcut opens the list of shortcuts, and Escape goes back to the text', async ({
  page,
}) => {
  const editorHandle = await openWithSelection(page);

  await page.keyboard.press('ControlOrMeta+/');
  const dialog = dialogOf(page);
  await expect(dialog).toBeVisible();
  await expect(page.getByLabel('Editor toolbar')).toBeHidden();
  await expect(dialog.getByRole('heading', { level: 3 })).toHaveText([
    'General',
    'Text',
    'Turn into',
    'Lines and blocks',
    'Type to format',
  ]);

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await page.keyboard.type('New');
  await expect
    .poll(async () => nodeText(await getBlock(page, editorHandle, 1)))
    .toBe('New');
});

// Windows reports the character; macOS, with Command, may report the digit.
for (const { name, init } of [
  { name: 'Windows', init: { key: '/', ctrlKey: true } },
  { name: 'macOS', init: { key: '7', metaKey: true } },
]) {
  test(`Where "/" is Shift+7, its keys open the shortcuts, not a list, on ${name}`, async ({
    page,
  }) => {
    const editorHandle = await openWithSelection(page);

    await page.locator('[data-slate-editor]').evaluate(
      (element, eventInit) =>
        element.dispatchEvent(
          new KeyboardEvent('keydown', {
            code: 'Digit7',
            shiftKey: true,
            bubbles: true,
            cancelable: true,
            ...eventInit,
          }),
        ),
      init,
    );

    await expect(dialogOf(page)).toBeVisible();
    expect((await getBlock(page, editorHandle, 1))?.listStyleType).toBe(
      undefined,
    );
  });
}

test('AltGr and a digit type a character, and are no shortcuts', async ({
  page,
}) => {
  const editorHandle = await openWithSelection(page);
  // Windows may send AltGr as Control and Alt.
  const send = (key: string, digit: number, modifierAltGraph: boolean) =>
    page.locator('[data-slate-editor]').evaluate(
      (element, init) =>
        element.dispatchEvent(
          new KeyboardEvent('keydown', {
            ...init,
            ctrlKey: true,
            altKey: true,
            bubbles: true,
            cancelable: true,
          }),
        ),
      { key, code: `Digit${digit}`, modifierAltGraph },
    );
  const block = async () => {
    const node = await getBlock(page, editorHandle, 1);
    return [node?.type, node?.listStyleType];
  };

  // In a Spanish keyboard, then in a German one. `dispatchEvent` returns
  // whether the browser goes on to type the character.
  for (const [key, digit] of [
    ['@', 2],
    ['#', 3],
    ['{', 7],
    ['[', 8],
  ] as const) {
    expect(await send(key, digit, true)).toBe(true);
    expect(await block()).toEqual(['p', undefined]);
  }

  // Control and Alt are.
  await send('2', 2, false);
  await expect.poll(block).toEqual(['h2', undefined]);
  await send('}', 0, true);
  expect(await block()).toEqual(['h2', undefined]);
  await send('0', 0, false);
  await expect.poll(block).toEqual(['p', undefined]);
});

test('The shortcuts open with a block selected, and from its menu', async ({
  page,
}) => {
  const editorHandle = await openWithSelection(page);
  const dialog = dialogOf(page);

  // Escape selects the block, and its own shortcuts work.
  await page.keyboard.press('Escape');
  const copies = async () =>
    (await getValue(page, editorHandle)).filter(
      (node) => nodeText(node) === TEXT,
    ).length;
  await page.keyboard.press('ControlOrMeta+d');
  await expect.poll(copies).toBe(2);
  await page.keyboard.press('ControlOrMeta+/');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  // The block is still selected.
  await page.keyboard.press('ControlOrMeta+d');
  await expect.poll(copies).toBe(3);

  await page
    .locator('[data-slate-editor]')
    .getByText(TEXT, { exact: true })
    .last()
    .click({ button: 'right' });
  await page
    .getByRole('menuitem', { name: 'Keyboard shortcuts', exact: true })
    .click();
  await expect(dialog).toBeVisible();
});

test('A button of the toolbar opens the shortcuts', async ({ page }) => {
  await openWithSelection(page);

  await page
    .getByLabel('Editor toolbar')
    .getByRole('button', { name: 'Keyboard shortcuts' })
    .click();

  await expect(dialogOf(page)).toBeVisible();
});

test('A pill at the bottom of the sidebar opens the shortcuts', async ({
  page,
}) => {
  const editorHandle = await openWithSelection(page);
  const sidebar = page.getByRole('complementary', { name: 'Sidebar' });
  const pill = sidebar.getByRole('button', { name: 'Keyboard shortcuts' });

  await expect(pill).toBeVisible();
  await expect(pill).toHaveAttribute(
    'aria-keyshortcuts',
    /^(Meta|Control)\+\/$/,
  );
  const bottomOf = async (locator: Locator) => {
    const box = (await locator.boundingBox())!;
    return box.y + box.height;
  };
  expect((await bottomOf(sidebar)) - (await bottomOf(pill))).toBeLessThan(40);

  await pill.click();
  await expect(dialogOf(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialogOf(page)).toBeHidden();

  // Also with the title, the first block of a new page.
  await selectPlateEditorText(
    page,
    editorHandle,
    { anchor: { path: [0, 0], offset: 0 }, focus: { path: [0, 0], offset: 6 } },
    'Native',
  );
  await expect(
    sidebar.getByRole('heading', { name: 'title', exact: true }),
  ).toBeVisible();
  await expect(pill).toBeVisible();
});

test('The pill shows for a text block inside a grid', async ({ page }) => {
  await login(page);
  const column = (id: string) => ({
    type: 'grid_column',
    id,
    size: 1,
    children: [{ type: 'p', children: [{ text: TEXT }] }],
  });
  const pageId = await createNativeBlocksPage(page, [], {
    extra: [
      {
        type: 'grid',
        id: 'shortcuts-grid',
        gap: 'm',
        stack: true,
        children: [column('a'), column('b')],
      },
    ],
  });
  await openInEditor(page, pageId);
  await selectPlateEditorPoint(page, await getEditorHandle(page), {
    path: [1, 0, 0, 0],
    offset: 0,
  });

  // With the settings of the column.
  const sidebar = page.getByRole('complementary', { name: 'Sidebar' });
  const pill = sidebar.getByRole('button', { name: 'Keyboard shortcuts' });
  await expect(
    sidebar.getByRole('heading', { name: 'Column 1 of 2' }),
  ).toBeVisible();
  await expect(pill).toBeVisible();

  // Not with the grid itself chosen.
  await page.keyboard.press('Escape');
  await expect(
    sidebar.getByRole('heading', { name: 'Grid', exact: true }),
  ).toBeVisible();
  await expect(pill).toBeHidden();
});

test('The pill shows on a new page, before anything is selected', async ({
  page,
}) => {
  await login(page);
  await page.goto('/@@add?type=Document');
  const sidebar = page.getByRole('complementary', { name: 'Sidebar' });
  const pill = sidebar.getByRole('button', { name: 'Keyboard shortcuts' });

  await expect(pill).toHaveCount(1);
  await expect(sidebar.getByRole('heading')).toHaveCount(0);
  await pill.click();
  await expect(dialogOf(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialogOf(page)).toBeHidden();

  // Still one, with the title's settings.
  await page.locator('[data-slate-editor] h1').first().click();
  await expect(sidebar.getByRole('heading', { name: 'title' })).toBeVisible();
  await expect(pill).toHaveCount(1);
});
