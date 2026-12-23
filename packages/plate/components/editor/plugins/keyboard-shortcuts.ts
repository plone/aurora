import type { SlateEditor } from 'platejs';
import { KEYS } from 'platejs';

import type { TranslateFunction } from './i18n';
import {
  getBlockShortcutCombos,
  getEditorShortcuts,
  getShortcutCombos,
} from './shortcut-keys';

export const KEYBOARD_SHORTCUTS_KEY = 'keyboardShortcuts';

/** Opens the list of shortcuts. */
export const SHORTCUTS_HELP_COMBO = 'mod+slash';

/**
 * Whether the keys pressed open the list of shortcuts. It looks at the
 * character, not at the position of the key, which has another character in
 * other layouts: the key that types "/" in a US keyboard is "-" in a German
 * one, where Control and "-" zoom out.
 *
 * Many keyboards, such as the Spanish and the German ones, type "/" with
 * Shift+7. With Command, macOS may report "7" for them, so these keys open
 * the list in every layout, and no other shortcut may use them.
 */
export const isShortcutsHelpEvent = (event: {
  key: string;
  code: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
}) =>
  (event.ctrlKey || event.metaKey) &&
  !event.altKey &&
  (event.key === '/' || (event.shiftKey && event.code === 'Digit7'));

export type ShortcutRow = {
  id: string;
  label: string;
  /** Alternative key combinations. */
  combos?: string[];
  /** What to type, instead of keys to press together. */
  typed?: string;
};

export type ShortcutGroup = {
  id: string;
  label: string;
  rows: ShortcutRow[];
};

/**
 * The shortcuts that work in an editor, grouped, for the shortcuts dialog.
 * The ones of the plugins are read from the editor, and the ones of a feature
 * the editor doesn't have are left out. A plugin of an add-on joins the list
 * with a `description` in its shortcut.
 */
export const getShortcutGroups = (
  editor: SlateEditor,
  t: TranslateFunction,
  isApple: boolean,
): ShortcutGroup[] => {
  const has = (key: string) => !!editor.plugins[key];
  const label = (key: string, defaultValue: string) =>
    t(`plate.shortcuts.${key}`, { defaultValue });

  const names = {
    bold: label('bold', 'Bold'),
    italic: label('italic', 'Italic'),
    strikethrough: label('strikethrough', 'Strikethrough'),
    code: label('code', 'Code'),
    highlight: label('highlight', 'Highlight'),
    text: label('text', 'Text'),
    bulletedList: label('bulletedList', 'Bulleted list'),
    numberedList: label('numberedList', 'Numbered list'),
    todoList: label('todoList', 'To-do list'),
    quote: label('quote', 'Quote'),
    codeBlock: label('codeBlock', 'Code block'),
  };
  const headings = ([2, 3, 4, 5, 6] as const).map((level) => ({
    type: `h${level}`,
    label: t('plate.shortcuts.heading', {
      defaultValue: 'Heading {{level}}',
      level,
    }),
    typed: '#'.repeat(level),
  }));

  const mark = (key: string, name: string): ShortcutRow => ({
    id: key,
    label: name,
    combos: getShortcutCombos(editor, `${key}.toggle`),
  });
  const block = (type: string, name: string): ShortcutRow => ({
    id: type,
    label: name,
    combos: getBlockShortcutCombos(editor, type),
  });
  const keys = (
    id: string,
    name: string,
    combos: string[],
    enabled = true,
  ): ShortcutRow => ({ id, label: name, combos: enabled ? combos : [] });
  const typed = (
    id: string,
    name: string,
    text: string,
    enabled: boolean,
  ): ShortcutRow => ({
    id: `typed-${id}`,
    label: name,
    typed: enabled ? text : undefined,
  });
  const hasTodo = !!getEditorShortcuts(editor)[`${KEYS.list}.toggleTodo`];

  const groups: ShortcutGroup[] = [
    {
      id: 'general',
      label: label('groups.general', 'General'),
      rows: [
        keys('help', label('title', 'Keyboard shortcuts'), [
          SHORTCUTS_HELP_COMBO,
        ]),
        keys('undo', label('undo', 'Undo'), ['mod+z']),
        keys(
          'redo',
          label('redo', 'Redo'),
          isApple ? ['mod+shift+z'] : ['mod+shift+z', 'mod+y'],
        ),
        typed(
          'insert',
          label('insertBlock', 'Insert a block'),
          '/',
          has(KEYS.slashCommand),
        ),
      ],
    },
    {
      id: 'text',
      label: label('groups.text', 'Text'),
      rows: [
        mark(KEYS.bold, names.bold),
        mark(KEYS.italic, names.italic),
        mark(KEYS.underline, label('underline', 'Underline')),
        mark(KEYS.strikethrough, names.strikethrough),
        mark(KEYS.code, names.code),
        mark(KEYS.highlight, names.highlight),
        mark(KEYS.sub, label('subscript', 'Subscript')),
        mark(KEYS.sup, label('superscript', 'Superscript')),
        keys(KEYS.link, label('link', 'Link'), ['mod+k'], has(KEYS.link)),
      ],
    },
    {
      id: 'turnInto',
      label: label('groups.turnInto', 'Turn into'),
      rows: [
        block(KEYS.p, names.text),
        ...headings.map((heading) => block(heading.type, heading.label)),
        block(KEYS.ol, names.numberedList),
        block(KEYS.ul, names.bulletedList),
        block(KEYS.listTodo, names.todoList),
        block(KEYS.blockquote, names.quote),
        block(KEYS.codeBlock, names.codeBlock),
      ],
    },
    {
      id: 'blocks',
      label: label('groups.blocks', 'Lines and blocks'),
      rows: [
        keys('indent', label('indent', 'Indent'), ['tab'], has(KEYS.indent)),
        keys(
          'outdent',
          label('outdent', 'Outdent'),
          ['shift+tab'],
          has(KEYS.indent),
        ),
        keys('lineBreak', label('lineBreak', 'Line break'), ['shift+enter']),
        keys(
          'newBelow',
          label('newBelow', 'New block below'),
          getShortcutCombos(editor, `${KEYS.exitBreak}.insert`),
        ),
        keys(
          'newAbove',
          label('newAbove', 'New block above'),
          getShortcutCombos(editor, `${KEYS.exitBreak}.insertBefore`),
        ),
        keys(
          'select',
          label('selectBlock', 'Select the block'),
          ['escape'],
          has(KEYS.blockSelection),
        ),
        keys(
          'duplicate',
          label('duplicate', 'Duplicate the selected blocks'),
          ['mod+d'],
          has(KEYS.blockSelection),
        ),
        keys(
          'delete',
          label('delete', 'Delete the selected blocks'),
          ['backspace'],
          has(KEYS.blockSelection),
        ),
      ],
    },
    {
      id: 'typed',
      label: label('groups.typed', 'Type to format'),
      rows: [
        ...headings.map((heading) =>
          typed(
            heading.type,
            heading.label,
            `${heading.typed} `,
            has(heading.type),
          ),
        ),
        typed(KEYS.ul, names.bulletedList, '- ', has(KEYS.list)),
        typed(KEYS.ol, names.numberedList, '1. ', has(KEYS.list)),
        typed(KEYS.listTodo, names.todoList, '[] ', hasTodo),
        typed(KEYS.blockquote, names.quote, '> ', has(KEYS.blockquote)),
        typed(KEYS.codeBlock, names.codeBlock, '```', has(KEYS.codeBlock)),
        typed(KEYS.hr, label('divider', 'Divider'), '---', has(KEYS.hr)),
        typed(KEYS.bold, names.bold, `**${names.text}**`, has(KEYS.bold)),
        typed(KEYS.italic, names.italic, `*${names.text}*`, has(KEYS.italic)),
        typed(
          KEYS.strikethrough,
          names.strikethrough,
          `~~${names.text}~~`,
          has(KEYS.strikethrough),
        ),
        typed(KEYS.code, names.code, `\`${names.text}\``, has(KEYS.code)),
      ],
    },
    {
      id: 'more',
      label: label('groups.more', 'More'),
      rows: Object.entries(getEditorShortcuts(editor)).flatMap(
        ([id, shortcut]) =>
          shortcut?.description
            ? [
                {
                  id,
                  label: t(shortcut.description, {
                    defaultValue: shortcut.description,
                  }),
                  combos: getShortcutCombos(editor, id),
                },
              ]
            : [],
      ),
    },
  ];

  return groups
    .map((group) => ({
      ...group,
      rows: group.rows.filter((row) => row.combos?.length || row.typed),
    }))
    .filter((group) => group.rows.length > 0);
};
