import * as React from 'react';

import type { PlateEditor } from 'platejs/react';

import { filterWords } from '@platejs/combobox';
import { Command } from 'cmdk';
import { SearchIcon, XIcon } from 'lucide-react';
import type { Path } from 'platejs';

import { cn } from '../../lib/utils';
import { useBlockMenu } from '../../hooks/use-block-menu';
import { useTranslation } from '../editor/plugins/i18n';
import type { SlashMenuItem } from '../editor/plugins/slash-menu';
import {
  blockMenuClass,
  blockMenuHeadingClass,
  blockMenuNoteClass,
  getBlockMenuItemClass,
  getBlockMenuItemsClass,
  getBlockMenuSections,
  getItemForKey,
  useHasMoreBelow,
} from './block-menu-list';

const filterItem = (value: string, search: string, keywords?: string[]) =>
  [value, ...(keywords ?? [])].some((term) => filterWords(term, search))
    ? 1
    : 0;

/**
 * The blocks to choose from at an insert point, with a filter. They're the
 * ones of the slash menu. Nothing changes in the page until one is chosen.
 */
export function BlockChooser({
  editor,
  path,
  onChoose,
  onClose,
}: {
  editor: PlateEditor;
  /** A block next to where the new one goes. */
  path: Path;
  onChoose: (item: SlashMenuItem) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { groups, nestingNote } = useBlockMenu(editor, path);
  const [highlighted, setHighlighted] = React.useState('');
  const [search, setSearch] = React.useState('');
  const filterLabel = t('plate.blockInsert.filter', {
    defaultValue: 'Filter blocks',
  });

  const { listProps } = useHasMoreBelow();
  const sections = getBlockMenuSections(groups, {
    filtering: search.trim() !== '',
    t,
  });

  return (
    <Command
      className="@container"
      label={filterLabel}
      filter={filterItem}
      value={highlighted}
      onValueChange={setHighlighted}
      onKeyDown={(event) => {
        const items = [
          ...event.currentTarget.querySelectorAll<HTMLElement>('[cmdk-item]'),
        ];
        const next = getItemForKey(
          event,
          items,
          items.find((item) => item.dataset.selected === 'true'),
        );
        if (next) {
          setHighlighted(next.dataset.value!);
          next.scrollIntoView({ block: 'nearest' });
        }
        if (next || event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
        }
      }}
    >
      <div className="flex items-center gap-2">
        <div
          className={`
            flex h-10 min-w-0 flex-1 items-center gap-2 rounded-md bg-quanta-snow px-2.5
            focus-within:ring-1 focus-within:ring-quanta-sapphire
          `}
        >
          <Command.Input
            value={search}
            onValueChange={setSearch}
            placeholder={filterLabel}
            className={`
              min-w-0 flex-1 bg-transparent text-sm outline-none
              placeholder:text-quanta-pigeon
            `}
          />
          <SearchIcon
            aria-hidden="true"
            className="size-4 shrink-0 text-quanta-sapphire"
          />
        </div>
        <button
          type="button"
          className={`
            flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-md
            text-quanta-iron
            hover:bg-quanta-snow
            focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none
          `}
          aria-label={t('plate.blockInsert.close', { defaultValue: 'Close' })}
          onClick={onClose}
        >
          <XIcon aria-hidden="true" className="size-4" />
        </button>
      </div>
      <Command.List
        {...listProps}
        className={cn(
          blockMenuClass,
          'max-h-[min(32rem,calc(var(--radix-popover-content-available-height)-4.5rem))]',
        )}
      >
        <Command.Empty className="mx-1 my-2 text-sm text-quanta-pigeon">
          {t('plate.blockInsert.noMatch', {
            defaultValue: 'No block matches.',
          })}
        </Command.Empty>
        {sections.map(({ key, heading, tiles, blocks }) => (
          <Command.Group
            key={key}
            heading={<div className={blockMenuHeadingClass}>{heading}</div>}
          >
            <div className={getBlockMenuItemsClass({ tiles })}>
              {blocks.map(({ item, keywords }) => (
                <Command.Item
                  key={item.value}
                  value={item.value}
                  keywords={keywords}
                  className={getBlockMenuItemClass({ tiles })}
                  onSelect={() => onChoose(item)}
                >
                  <span aria-hidden="true">{item.icon}</span>
                  {item.label ?? item.value}
                </Command.Item>
              ))}
            </div>
          </Command.Group>
        ))}
        {nestingNote && <p className={blockMenuNoteClass}>{nestingNote}</p>}
      </Command.List>
    </Command>
  );
}
