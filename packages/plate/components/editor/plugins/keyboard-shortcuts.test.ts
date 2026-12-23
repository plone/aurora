import { createPlateEditor, createPlatePlugin } from 'platejs/react';
import { describe, expect, it } from 'vitest';

import { RichTextEditorKit } from '../richtext-editor-kit';
import { BasicMarksKit } from './basic-marks-kit';
import { fallbackTranslate } from './i18n';
import { getShortcutGroups } from './keyboard-shortcuts';
import {
  getKeyLabels,
  getShortcutCombos,
  toAriaKeyShortcuts,
} from './shortcut-keys';

const labels = (editor: ReturnType<typeof createPlateEditor>) =>
  Object.fromEntries(
    getShortcutGroups(editor, fallbackTranslate, true).map((group) => [
      group.id,
      group.rows.map((row) => row.label),
    ]),
  );

describe('keyboard shortcuts', () => {
  it('writes the keys of each platform', () => {
    expect(getKeyLabels('mod+alt+2', true)).toEqual(['⌘', '⌥', '2']);
    expect(getKeyLabels('mod+shift+period', false)).toEqual([
      'Ctrl',
      'Shift',
      '.',
    ]);
    expect(toAriaKeyShortcuts(['mod+shift+7', 'mod+slash'], false)).toBe(
      'Control+Shift+7 Control+/',
    );
  });

  it('reads the keys from the plugins, in every form Plate accepts', () => {
    const editor = createPlateEditor({
      plugins: [
        ...BasicMarksKit,
        createPlatePlugin({
          key: 'alert',
          shortcuts: { toggle: { keys: ['mod+alt+9', 'mod+j'] } },
        }),
      ],
    });

    expect(getShortcutCombos(editor, 'bold.toggle')).toEqual(['mod+b']);
    expect(getShortcutCombos(editor, 'code.toggle')).toEqual(['mod+e']);
    expect(getShortcutCombos(editor, 'alert.toggle')).toEqual([
      'mod+alt+9',
      'mod+j',
    ]);
    expect(getShortcutCombos(editor, 'missing.toggle')).toEqual([]);
  });

  it('lists only what the editor has', () => {
    const groups = labels(createPlateEditor({ plugins: RichTextEditorKit }));

    expect(groups.text).toEqual(['Bold', 'Italic', 'Link']);
    expect(groups.turnInto).toEqual([
      'Text',
      'Heading 2',
      'Heading 3',
      'Heading 4',
      'Numbered list',
      'Bulleted list',
    ]);
    expect(groups.typed).not.toContain('To-do list');
    expect(groups.more).toBeUndefined();
  });

  it('lists the shortcuts of an add-on that have a description', () => {
    const editor = createPlateEditor({
      plugins: [
        createPlatePlugin({
          key: 'alert',
          shortcuts: {
            toggle: { keys: 'mod+alt+9', description: 'Alert' },
            hidden: { keys: 'mod+alt+1' },
          },
        }),
      ],
    });

    expect(labels(editor).more).toEqual(['Alert']);
  });
});
