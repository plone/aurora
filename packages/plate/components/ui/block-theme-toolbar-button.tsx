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
  BlockThemeSwatch,
  MissingBlockTheme,
  offersNativeBlockTheme,
} from './block-theme-picker';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from './dropdown-menu';
import { getStoredBlockTheme, setBlockTheme } from './layout-and-appearance';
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
 * a shortcut to the one in their sidebar settings, with a short list of the
 * themes. The button shows the current one. It only shows where a block offers a Theme:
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

  return (
    <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenuTrigger asChild>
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
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="start"
        className="min-w-44"
        // Back to the text, with its selection.
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          editor.tf.focus();
        }}
      >
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          {label}
        </DropdownMenuLabel>
        {missing && !isMixed && (
          <MissingBlockTheme
            name={missing}
            t={t}
            className="mx-1 mb-1 max-w-56"
          />
        )}
        <DropdownMenuRadioGroup
          aria-label={label}
          className="flex flex-col gap-0.5"
          value={isMixed ? '' : theme.name}
          onValueChange={(name) =>
            editor.tf.withoutNormalizing(() => {
              for (const [node, path] of entries) {
                setBlockTheme(editor, node, path, name);
              }
            })
          }
        >
          {themes.map((item) => (
            <DropdownMenuRadioItem
              key={item.name}
              value={item.name}
              // The current theme is highlighted, instead of marked.
              className={`
                pl-2
                *:first:hidden
                focus-visible:ring-2 focus-visible:ring-quanta-sapphire
                data-[state=checked]:bg-quanta-arctic data-[state=checked]:font-medium
              `}
            >
              <BlockThemeSwatch
                theme={item}
                className={cn(
                  'size-6 text-[0.625rem]',
                  missing &&
                    !isMixed &&
                    item === theme &&
                    'border-dashed border-quanta-sapphire',
                )}
              />
              {item.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
