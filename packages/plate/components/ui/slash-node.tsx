import * as React from 'react';

import type { PlateElementProps } from 'platejs/react';

import { useComboboxContext } from '@ariakit/react';
import type { TComboboxInputElement } from 'platejs';
import { PlateElement } from 'platejs/react';

import { useBlockMenu } from '../../hooks/use-block-menu';
import { cn } from '../../lib/utils';
import { prepareInsertAnimation } from '../editor/plugins/block-insert/animate-insertion';
import {
  ensureEditorFocus,
  onceRendered,
} from '../editor/plugins/block-insert/once-rendered';
import { useTranslation } from '../editor/plugins/i18n';
import { getBlockShortcutCombos } from '../editor/plugins/shortcut-keys';
import {
  blockMenuClass,
  blockMenuHeadingClass,
  blockMenuNoteClass,
  blockMenuPopoverClass,
  getBlockMenuItemClass,
  getBlockMenuItemsClass,
  getBlockMenuSections,
  getItemForKey,
  useHasMoreBelow,
} from './block-menu-list';
import {
  InlineCombobox,
  InlineComboboxContent,
  InlineComboboxEmpty,
  InlineComboboxGroup,
  InlineComboboxGroupLabel,
  InlineComboboxInput,
  InlineComboboxItem,
} from './inline-combobox';
import { ShortcutHint } from './shortcut';

export function SlashInputElement(
  props: PlateElementProps<TComboboxInputElement>,
) {
  return (
    <PlateElement {...props} as="span">
      <InlineCombobox element={props.element} trigger="/">
        <SlashMenu editor={props.editor} path={props.path} />
      </InlineCombobox>

      {props.children}
    </PlateElement>
  );
}

/** The input after the "/", and the list of blocks: the block chooser's. */
function SlashMenu({
  editor,
  path,
}: Pick<PlateElementProps<TComboboxInputElement>, 'editor' | 'path'>) {
  const { t } = useTranslation();
  const { groups, nestingNote } = useBlockMenu(editor, path, {
    inText: true,
  });
  const noteId = React.useId();
  const store = useComboboxContext()!;
  const search = store.useState('value');
  const animate = React.useRef(() => {});
  const { list, listProps } = useHasMoreBelow();
  const sections = getBlockMenuSections(groups, {
    filtering: search.trim() !== '',
    t,
  });

  return (
    <>
      <InlineComboboxInput
        {...(nestingNote ? { 'aria-describedby': noteId } : {})}
        // Before the combobox and the editor, which have their own arrow keys
        onKeyDownCapture={(event) => {
          const items = [
            ...(list?.querySelectorAll<HTMLElement>('[role="option"]') ?? []),
          ];
          const next = getItemForKey(
            event,
            items,
            items.find((item) => item.hasAttribute('data-active-item')),
          );
          if (!next) return;
          event.preventDefault();
          event.stopPropagation();
          store.move(next.id);
        }}
      />

      <InlineComboboxContent
        className={cn(blockMenuPopoverClass, 'max-h-none overflow-visible')}
      >
        <div className="@container">
          <div
            {...listProps}
            className={cn(
              blockMenuClass,
              'max-h-[min(32rem,calc(var(--popover-available-height)-2rem))]',
            )}
          >
            <div>
              <InlineComboboxEmpty className="mx-1 text-quanta-pigeon">
                {t('plate.slashMenu.noResults', { defaultValue: 'No results' })}
              </InlineComboboxEmpty>

              {sections.map(({ key, heading, tiles, blocks }) => (
                <InlineComboboxGroup
                  key={key}
                  className={`
                    py-0
                    not-first:mt-3
                    not-last:border-b-0
                  `}
                >
                  <InlineComboboxGroupLabel
                    className={cn(
                      blockMenuHeadingClass,
                      'mt-0 px-0 font-normal',
                    )}
                  >
                    {heading}
                  </InlineComboboxGroupLabel>

                  <div className={getBlockMenuItemsClass({ tiles })}>
                    {blocks.map(({ item, keywords }) => (
                      <InlineComboboxItem
                        key={item.value}
                        value={item.value}
                        label={item.label}
                        keywords={keywords}
                        focusEditor={item.focusEditor}
                        focusOnHover
                        className={cn(
                          'mx-0 h-auto rounded-none',
                          getBlockMenuItemClass({ tiles }),
                        )}
                        // Measures the page before the input leaves it
                        onClickCapture={() => {
                          const at = editor.api.block()?.[1];
                          animate.current = at
                            ? prepareInsertAnimation(editor, at)
                            : () => {};
                        }}
                        onClick={() => {
                          item.onSelect(editor, item.value);
                          onceRendered(editor, () => {
                            if (item.focusEditor !== false) {
                              ensureEditorFocus(editor);
                            }
                            animate.current();
                          });
                        }}
                      >
                        <span aria-hidden="true">{item.icon}</span>
                        {/* Below the label: the columns are narrow. */}
                        <span className="flex min-w-0 flex-col">
                          {item.label ?? item.value}
                          <ShortcutHint
                            className="ml-0 pl-0 text-[0.625rem] leading-3 text-quanta-pigeon"
                            combo={
                              item.shortcut ??
                              getBlockShortcutCombos(editor, item.value)[0]
                            }
                          />
                        </span>
                      </InlineComboboxItem>
                    ))}
                  </div>
                </InlineComboboxGroup>
              ))}
              {nestingNote && (
                <p id={noteId} className={blockMenuNoteClass}>
                  {nestingNote}
                </p>
              )}
            </div>
          </div>
        </div>
      </InlineComboboxContent>
    </>
  );
}
