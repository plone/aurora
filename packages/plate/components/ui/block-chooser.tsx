import * as React from 'react';

import type { PlateEditor } from 'platejs/react';

import { filterWords } from '@platejs/combobox';
import { Command } from 'cmdk';
import { SearchIcon, XIcon } from 'lucide-react';
import { KEYS, type Path } from 'platejs';

import { cn } from '../../lib/utils';
import { useBlockMenu } from '../../hooks/use-block-menu';
import { useTranslation } from '../editor/plugins/i18n';
import type { SlashMenuItem } from '../editor/plugins/slash-menu';

/** The blocks offered first, when they're available. */
const MOST_USED = [KEYS.p, 'block_image'];

const filterItem = (value: string, search: string, keywords?: string[]) =>
  [value, ...(keywords ?? [])].some((term) => filterWords(term, search))
    ? 1
    : 0;

/**
 * The item above or below the highlighted one, in its column. The list's own
 * keys follow the document's order, which goes across the two columns.
 */
const getVerticalNeighbour = (list: HTMLElement, direction: 1 | -1) => {
  const items = [...list.querySelectorAll<HTMLElement>('[cmdk-item]')];
  const current = items.find((item) => item.dataset.selected === 'true');
  if (!current) return undefined;
  const from = current.getBoundingClientRect();
  const distance = (item: HTMLElement) =>
    (item.getBoundingClientRect().top - from.top) * direction;
  const further = items.filter((item) => distance(item) > 1);
  if (further.length === 0) return undefined;
  const nearest = Math.min(...further.map(distance));
  const row = further.filter((item) => distance(item) - nearest < 1);
  return (
    row.find(
      (item) => Math.abs(item.getBoundingClientRect().left - from.left) < 1,
    ) ?? row[0]
  );
};

const headingClass = `
  **:[[cmdk-group-heading]]:mx-1 **:[[cmdk-group-heading]]:mt-3
  **:[[cmdk-group-heading]]:text-xs **:[[cmdk-group-heading]]:text-quanta-pigeon
  **:[[cmdk-group-items]]:grid **:[[cmdk-group-items]]:grid-cols-2
`;

const itemClass = `
  flex cursor-pointer items-center text-sm text-quanta-sapphire outline-none select-none
  data-[selected=true]:bg-quanta-arctic
  [&_svg]:shrink-0 [&_svg]:text-quanta-iron
`;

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

  const blocks = groups.flatMap(({ group, label, items }) =>
    items.map((item) => ({
      item,
      keywords: [...(item.keywords ?? []), item.label, label ?? group].filter(
        (keyword): keyword is string => !!keyword,
      ),
    })),
  );
  // While filtering, all the matches are in one list.
  const filtering = search.trim() !== '';
  const mostUsed = filtering
    ? []
    : MOST_USED.flatMap((value) =>
        blocks.filter(({ item }) => item.value === value),
      );
  const rest = blocks.filter((block) => !mostUsed.includes(block));

  return (
    <Command
      label={filterLabel}
      filter={filterItem}
      value={highlighted}
      onValueChange={setHighlighted}
      onKeyDown={(event) => {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
        event.preventDefault();
        const next = getVerticalNeighbour(
          event.currentTarget,
          event.key === 'ArrowDown' ? 1 : -1,
        );
        if (!next) return;
        setHighlighted(next.dataset.value!);
        next.scrollIntoView({ block: 'nearest' });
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
        className={`
          max-h-[min(26rem,calc(var(--radix-popover-content-available-height)-4.5rem))]
          overflow-y-auto
        `}
      >
        <Command.Empty className="mx-1 my-2 text-sm text-quanta-pigeon">
          {t('plate.blockInsert.noMatch', {
            defaultValue: 'No block matches.',
          })}
        </Command.Empty>
        {mostUsed.length > 0 && (
          <Command.Group
            heading={t('plate.blockInsert.mostUsed', {
              defaultValue: 'Most used',
            })}
            className={cn(
              headingClass,
              `**:[[cmdk-group-heading]]:mb-2 **:[[cmdk-group-items]]:gap-2`,
            )}
          >
            {mostUsed.map(({ item, keywords }) => (
              <Command.Item
                key={item.value}
                value={item.value}
                keywords={keywords}
                className={cn(
                  itemClass,
                  `
                    h-18 flex-col justify-center gap-1.5 rounded-md bg-quanta-snow font-medium
                    [&_svg]:size-5.5
                  `,
                )}
                onSelect={() => onChoose(item)}
              >
                <span aria-hidden="true">{item.icon}</span>
                {item.label ?? item.value}
              </Command.Item>
            ))}
          </Command.Group>
        )}
        <Command.Group
          heading={
            filtering
              ? t('plate.blockInsert.matching', {
                  defaultValue: 'Matching blocks',
                })
              : t('plate.blockInsert.all', { defaultValue: 'All blocks' })
          }
          className={cn(
            headingClass,
            `**:[[cmdk-group-heading]]:mb-1 **:[[cmdk-group-items]]:gap-x-2`,
          )}
        >
          {rest.map(({ item, keywords }) => (
            <Command.Item
              key={item.value}
              value={item.value}
              keywords={keywords}
              className={cn(
                itemClass,
                `
                  min-h-10 gap-2.5 border-b border-quanta-smoke px-1.5
                  [&_svg]:size-4
                `,
              )}
              onSelect={() => onChoose(item)}
            >
              <span aria-hidden="true">{item.icon}</span>
              {item.label ?? item.value}
            </Command.Item>
          ))}
        </Command.Group>
        {nestingNote && (
          <p className="mx-1 mt-2 text-xs text-quanta-pigeon">{nestingNote}</p>
        )}
      </Command.List>
    </Command>
  );
}
