import * as React from 'react';

import type { DropdownMenuProps } from '@radix-ui/react-dropdown-menu';

import { DropdownMenuItemIndicator } from '@radix-ui/react-dropdown-menu';
import { CheckIcon, PaletteIcon } from 'lucide-react';
import { PathApi, type SlateEditor, type TElement } from 'platejs';
import { useEditorRef, useEditorSelector } from 'platejs/react';

import {
  getBlockThemes,
  resolveBlockTheme,
  THEME_FIELD,
} from '../editor/plugins/block-themes';
import { getContainerSpecs } from '../editor/plugins/containers/registry';
import { useTranslation } from '../editor/plugins/i18n';
import {
  BlockThemeSwatch,
  MissingBlockTheme,
  offersNativeBlockTheme,
} from './block-theme-picker';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from './dropdown-menu';
import { setBlockTheme } from './layout-and-appearance';
import { ToolbarButton } from './toolbar';

/**
 * The block whose Theme the toolbar sets: the closest block around the
 * caret that offers one, such as a paragraph, or a table around a cell's
 * paragraph. It stops at a container's blocks parent, such as a grid column: the
 * container's settings have its Theme.
 */
const getThemableBlock = (
  editor: SlateEditor,
): [TElement, number[]] | undefined => {
  const lowest = editor.api.block();
  if (!lowest) return undefined;
  const blocksParents = new Set(
    getContainerSpecs(editor).map((spec) => spec.blocksParent),
  );
  const path = lowest[1];
  for (let length = path.length; length > 0; length -= 1) {
    const at = path.slice(0, length);
    const node = editor.api.node<TElement>(at)?.[0];
    if (!node || blocksParents.has(node.type)) return undefined;
    if (offersNativeBlockTheme(editor, node, at)) return [node, at];
  }
  return undefined;
};

/**
 * The Theme of the Plate.js block that holds the caret, such as a
 * paragraph or a heading, which have no settings form. It only shows where
 * the block offers a Theme: not inside a container, which gives its own.
 */
export function BlockThemeToolbarButton(props: DropdownMenuProps) {
  const editor = useEditorRef();
  const { t } = useTranslation();
  const [open, setOpen] = React.useState(false);

  const entry = useEditorSelector(
    (current) => getThemableBlock(current as SlateEditor),
    [],
    {
      // The path too: a block keeps its node when one above it moves it.
      equalityFn: (a, b) =>
        a?.[0] === b?.[0] && (!a || !b || PathApi.equals(a[1], b[1])),
    },
  );

  if (!entry) return null;
  const [node, path] = entry as [TElement, number[]];
  const themes = getBlockThemes();
  const { theme: shown, missing } = resolveBlockTheme(
    node[THEME_FIELD],
    themes,
  );
  const label = t('plate.blockThemes.theme', { defaultValue: 'Theme' });

  return (
    <DropdownMenu open={open} onOpenChange={setOpen} modal={false} {...props}>
      <DropdownMenuTrigger asChild>
        <ToolbarButton
          pressed={open}
          tooltip={label}
          aria-label={label}
          isDropdown
        >
          <PaletteIcon />
        </ToolbarButton>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" aria-label={label}>
        {missing && (
          <MissingBlockTheme
            name={missing}
            t={t}
            className="mb-1 max-w-[220px]"
          />
        )}
        <DropdownMenuRadioGroup
          value={shown?.name}
          onValueChange={(theme) => {
            setBlockTheme(editor as unknown as SlateEditor, node, path, theme);
            editor.tf.focus();
          }}
        >
          {themes.map((theme) => (
            <DropdownMenuRadioItem
              key={theme.name}
              className={`
                min-w-[180px] pl-2
                *:first:[span]:hidden
              `}
              value={theme.name}
            >
              <span
                className={`
                  pointer-events-none absolute right-2 flex size-3.5 items-center justify-center
                `}
              >
                <DropdownMenuItemIndicator>
                  <CheckIcon />
                </DropdownMenuItemIndicator>
              </span>
              <span className="mr-2 inline-flex">
                <BlockThemeSwatch
                  theme={theme}
                  className={
                    missing && theme === shown
                      ? 'border-2 border-dashed border-quanta-sapphire'
                      : undefined
                  }
                />
              </span>
              {theme.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
