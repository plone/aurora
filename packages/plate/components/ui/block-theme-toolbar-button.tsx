import * as React from 'react';

import { PathApi, type Path, type SlateEditor, type TElement } from 'platejs';
import { useEditorRef, useEditorSelector } from 'platejs/react';

import {
  getBlockThemes,
  resolveBlockTheme,
} from '../editor/plugins/block-themes';
import { getContainerSpecs } from '../editor/plugins/containers/registry';
import { useTranslation } from '../editor/plugins/i18n';
import { cn } from '../../lib/utils';
import {
  BlockThemePicker,
  BlockThemeSwatch,
  offersNativeBlockTheme,
} from './block-theme-picker';
import {
  getStoredBlockTheme,
  resetBlockTheme,
  setBlockTheme,
} from './layout-and-appearance';
import { Popover, PopoverContent, PopoverTrigger } from './popover';
import { ToolbarButton } from './toolbar';

type BlockEntry = [TElement, Path];

/**
 * The block around a path whose Theme the toolbar sets: the closest one that
 * offers one, such as a paragraph, or a table around a cell's paragraph. It
 * stops at a container's blocks parent, such as a grid column: the
 * container's settings have its Theme.
 */
const getThemableBlock = (
  editor: SlateEditor,
  path: Path,
  blocksParents: Set<string>,
): BlockEntry | undefined => {
  for (let length = path.length; length > 0; length -= 1) {
    const at = path.slice(0, length);
    const node = editor.api.node<TElement>(at)?.[0];
    if (!node || blocksParents.has(node.type)) return undefined;
    if (offersNativeBlockTheme(editor, node, at)) return [node, at];
  }
  return undefined;
};

/** The blocks in the selection whose Theme the toolbar sets. */
const getThemableBlocks = (editor: SlateEditor): BlockEntry[] => {
  if (!editor.selection) return [];
  const blocksParents = new Set(
    getContainerSpecs(editor).map((spec) => spec.blocksParent),
  );
  const found = new Map<string, BlockEntry>();
  // A triple click selects up to the start of the next block, which isn't
  // meant.
  const at = editor.api.unhangRange(editor.selection);
  for (const [, path] of editor.api.blocks({ at, mode: 'lowest' })) {
    const entry = getThemableBlock(editor, path, blocksParents);
    if (entry) found.set(entry[1].join('.'), entry);
  }
  return [...found.values()];
};

// The paths too: a block keeps its node when one above it moves it.
const areSameBlocks = (a: BlockEntry[], b: BlockEntry[]) =>
  a.length === b.length &&
  a.every(
    ([node, path], index) =>
      node === b[index]![0] && PathApi.equals(path, b[index]![1]),
  );

/**
 * The Theme of the selected Plate.js blocks, such as paragraphs and headings:
 * a shortcut to the one in their sidebar settings, with the same picker. The
 * button shows the current theme. It only shows where a block offers a Theme:
 * not inside a container, which gives its own.
 */
export function BlockThemeToolbarButton() {
  const editor = useEditorRef() as unknown as SlateEditor;
  const { t } = useTranslation();
  const [open, setOpen] = React.useState(false);

  const entries = useEditorSelector(
    (current) => getThemableBlocks(current as unknown as SlateEditor),
    [],
    { equalityFn: areSameBlocks },
  );

  if (entries.length === 0) return null;
  const themes = getBlockThemes();
  const stored = entries.map(([node, path]) =>
    getStoredBlockTheme(editor, node, path),
  );
  const { theme, missing } = resolveBlockTheme(stored[0], themes);
  if (!theme) return null;
  const isMixed = stored.some((name) => {
    const other = resolveBlockTheme(name, themes);
    return other.theme !== theme || other.missing !== missing;
  });

  const label = t('plate.blockThemes.theme', { defaultValue: 'Theme' });
  const current = isMixed
    ? t('plate.blockThemes.mixed', { defaultValue: 'Mixed' })
    : theme.label;

  const update = (change: (node: TElement, path: Path) => void) =>
    editor.tf.withoutNormalizing(() => {
      for (const [node, path] of entries) change(node, path);
    });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <ToolbarButton
          pressed={open}
          tooltip={label}
          aria-label={`${label}: ${current}`}
          isDropdown
        >
          {!isMixed && (
            <BlockThemeSwatch
              theme={theme}
              className={cn(
                'size-4 overflow-hidden text-[0px]',
                missing && 'border-dashed border-quanta-sapphire',
              )}
            />
          )}
          <span className="max-w-24 truncate">{current}</span>
        </ToolbarButton>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        aria-label={label}
        className="ignore-click-outside/toolbar w-auto max-w-72 min-w-52 p-3"
        // Back to the text, with its selection.
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          editor.tf.focus();
        }}
      >
        <BlockThemePicker
          label={label}
          themes={themes}
          value={stored[0]}
          isMixed={isMixed}
          // It stays open, so the arrow keys can go through the themes.
          onChange={(name) =>
            update((node, path) => setBlockTheme(editor, node, path, name))
          }
          onReset={() => {
            update((node, path) => resetBlockTheme(editor, node, path));
            setOpen(false);
          }}
          t={t}
        />
      </PopoverContent>
    </Popover>
  );
}
