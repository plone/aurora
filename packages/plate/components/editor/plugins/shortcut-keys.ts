import type { SlateEditor } from 'platejs';
import { KEYS } from 'platejs';

/**
 * Key combinations, written as Plate's `shortcuts` write them: `mod+alt+2`,
 * where `mod` is Command on Apple devices and Control elsewhere.
 */

type Combo = string;

const APPLE_KEYS: Record<string, string> = {
  mod: '⌘',
  meta: '⌘',
  ctrl: '⌃',
  alt: '⌥',
  shift: '⇧',
  enter: '↵',
  backspace: '⌫',
};

const OTHER_KEYS: Record<string, string> = {
  mod: 'Ctrl',
  meta: 'Meta',
  ctrl: 'Ctrl',
  alt: 'Alt',
  shift: 'Shift',
  enter: 'Enter',
  backspace: 'Backspace',
};

const COMMON_KEYS: Record<string, string> = {
  comma: ',',
  period: '.',
  slash: '/',
  escape: 'Esc',
  tab: 'Tab',
};

const ARIA_KEYS: Record<string, string> = {
  ctrl: 'Control',
  meta: 'Meta',
  alt: 'Alt',
  shift: 'Shift',
  comma: ',',
  period: '.',
  slash: '/',
  enter: 'Enter',
  backspace: 'Backspace',
  escape: 'Escape',
  tab: 'Tab',
};

const splitCombo = (combo: Combo) => combo.toLowerCase().split('+');

/** The labels of the keys of a combination, such as `['⌘', '⌥', '2']`. */
export const getKeyLabels = (combo: Combo, isApple: boolean) =>
  splitCombo(combo).map(
    (key) =>
      (isApple ? APPLE_KEYS : OTHER_KEYS)[key] ??
      COMMON_KEYS[key] ??
      key.toUpperCase(),
  );

/** The value of `aria-keyshortcuts` for some combinations. */
export const toAriaKeyShortcuts = (combos: Combo[], isApple: boolean) =>
  combos
    .map((combo) =>
      splitCombo(combo)
        .map((key) => (key === 'mod' ? (isApple ? 'meta' : 'ctrl') : key))
        .map((key) => ARIA_KEYS[key] ?? key.toUpperCase())
        .join('+'),
    )
    .join(' ');

/**
 * Whether AltGr is pressed. Windows sends it as Control and Alt, and with it
 * many keyboards type a character, such as "@" with 2 in a Spanish one: it's
 * not a shortcut. With Command, it's the Option key of a Mac in some browsers.
 */
export const isAltGraphEvent = (event: KeyboardEvent) =>
  !event.metaKey && !!event.getModifierState?.('AltGraph');

/** A shortcut with Control and Alt, which leaves the keys of AltGr alone. */
export const altShortcut = (keys: string) => ({
  keys,
  ignoreEventWhen: isAltGraphEvent,
});

/** Plate accepts a string, a list of strings, or a list of lists of keys. */
const toCombos = (keys: unknown): Combo[] => {
  const combos = typeof keys === 'string' ? keys.split(',') : keys;
  if (!Array.isArray(combos)) return [];
  return combos.map((combo) =>
    (Array.isArray(combo) ? combo.join('+') : String(combo))
      .trim()
      .toLowerCase(),
  );
};

type EditorShortcut = { keys?: unknown; description?: string };

/** The shortcuts of the editor's plugins, by `<plugin key>.<shortcut name>`. */
export const getEditorShortcuts = (editor: SlateEditor) =>
  ((editor.meta as { shortcuts?: Record<string, EditorShortcut | null> })
    .shortcuts ?? {}) as Record<string, EditorShortcut | null>;

/**
 * The key combinations of a shortcut of the editor, such as `bold.toggle`.
 * They come from the plugins, so a plugin configured with other keys, or
 * without the shortcut, shows what really works.
 */
export const getShortcutCombos = (
  editor: SlateEditor,
  shortcut: string,
): Combo[] => toCombos(getEditorShortcuts(editor)[shortcut]?.keys);

/** The names of the shortcuts of `listShortcuts`. */
const BLOCK_SHORTCUTS: Record<string, string> = {
  [KEYS.p]: `${KEYS.p}.toggleParagraph`,
  [KEYS.ol]: `${KEYS.list}.toggleNumbered`,
  [KEYS.ul]: `${KEYS.list}.toggleBulleted`,
  [KEYS.listTodo]: `${KEYS.list}.toggleTodo`,
};

/** The key combinations that turn the current block into `type`. */
export const getBlockShortcutCombos = (editor: SlateEditor, type: string) =>
  getShortcutCombos(editor, BLOCK_SHORTCUTS[type] ?? `${type}.toggle`);
