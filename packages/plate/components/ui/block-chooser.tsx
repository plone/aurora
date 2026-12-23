import * as React from 'react';

import type { PlateEditor } from 'platejs/react';

import { filterWords } from '@platejs/combobox';
import { Command } from 'cmdk';
import { SearchIcon, XIcon } from 'lucide-react';
import { KEYS, type Path } from 'platejs';

import { cn } from '../../lib/utils';
import { useBlockMenu } from '../../hooks/use-block-menu';
import { useTranslation } from '../editor/plugins/i18n';
import type {
  SlashMenuGroup,
  SlashMenuItem,
} from '../editor/plugins/slash-menu';

/**
 * The groups of the slash menu, in the chooser's order: the Plone blocks
 * first, and the text blocks, which are quick to type or to add with "/",
 * last. The other groups stay between them, as the menu has them.
 */
const sortGroups = (groups: SlashMenuGroup[]) => {
  const place = ({ group }: SlashMenuGroup) =>
    group === 'Blocks' ? 0 : group === 'Text blocks' ? 2 : 1;
  return [...groups].sort((a, b) => place(a) - place(b));
};

/** Whether the list has more to show below. */
const useHasMoreBelow = () => {
  const listRef = React.useRef<HTMLDivElement>(null);
  const [hasMore, setHasMore] = React.useState(false);
  const update = React.useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    setHasMore(list.scrollHeight - list.scrollTop - list.clientHeight > 1);
  }, []);

  React.useEffect(() => {
    const list = listRef.current;
    if (!list || typeof ResizeObserver === 'undefined') return;
    // The room for the list, and its content while filtering
    const observer = new ResizeObserver(update);
    observer.observe(list);
    if (list.firstElementChild) observer.observe(list.firstElementChild);
    return () => observer.disconnect();
  }, [update]);

  return { hasMore, listRef, update };
};

const filterItem = (value: string, search: string, keywords?: string[]) =>
  [value, ...(keywords ?? [])].some((term) => filterWords(term, search))
    ? 1
    : 0;

/**
 * The item above or below the highlighted one, in its column. The list's own
 * keys follow the document's order, which goes across the columns.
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
  // The rows don't all have the same columns: the nearest one.
  const across = (item: HTMLElement) =>
    Math.abs(item.getBoundingClientRect().left - from.left);
  return row.reduce((best, item) =>
    across(item) < across(best) ? item : best,
  );
};

const headingClass = `
  **:[[cmdk-group-heading]]:mx-1 **:[[cmdk-group-heading]]:mt-3
  **:[[cmdk-group-heading]]:text-xs **:[[cmdk-group-heading]]:text-quanta-pigeon
  **:[[cmdk-group-items]]:grid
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

  const { hasMore, listRef, update } = useHasMoreBelow();

  const blocks = sortGroups(groups).flatMap(({ group, label, items }) =>
    items.map((item) => ({
      group,
      heading:
        group === 'Advanced blocks'
          ? t('plate.blockInsert.layout', { defaultValue: 'Layout' })
          : (label ?? group),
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
    : blocks
        .filter(({ item }) => item.mostUsed)
        // Text always comes first.
        .sort(
          (a, b) =>
            Number(b.item.value === KEYS.p) - Number(a.item.value === KEYS.p),
        );
  const rest = blocks.filter((block) => !mostUsed.includes(block));
  const sections = filtering
    ? [
        {
          key: 'matching',
          heading: t('plate.blockInsert.matching', {
            defaultValue: 'Matching blocks',
          }),
          blocks: rest,
        },
      ]
    : [...new Set(rest.map(({ group }) => group))].map((group) => {
        const own = rest.filter((block) => block.group === group);
        return { key: group, heading: own[0].heading, blocks: own };
      });

  return (
    <Command
      className="@container"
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
      {/* The scrollbar is in the popover's padding, and shows only while the
          pointer is over the list: the fade tells that there's more. The content
          is as wide as the filter's row, also where scrollbars take no room. */}
      <Command.List
        ref={listRef}
        onScroll={update}
        data-more-below={hasMore || undefined}
        className={`
          -mr-2.75 max-h-[min(32rem,calc(var(--radix-popover-content-available-height)-4.5rem))]
          scroll-pb-10 overflow-x-hidden overflow-y-auto
          [scrollbar-color:transparent_transparent]
          [scrollbar-gutter:stable]
          [scrollbar-width:thin]
          hover:[scrollbar-color:var(--color-quanta-silver)_transparent]
          data-more-below:mask-b-from-[calc(100%-2rem)]
          *:[[cmdk-list-sizer]]:w-[100cqw]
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
              `
                **:[[cmdk-group-heading]]:mb-2 **:[[cmdk-group-items]]:grid-cols-4
                **:[[cmdk-group-items]]:gap-2
              `,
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
                    min-h-16 flex-col justify-center gap-1 rounded-md bg-quanta-snow p-1 text-center
                    text-xs font-medium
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
        {sections.map((section) => (
          <Command.Group
            key={section.key}
            heading={section.heading}
            className={cn(
              headingClass,
              `
                **:[[cmdk-group-heading]]:mb-1 **:[[cmdk-group-items]]:grid-cols-2
                **:[[cmdk-group-items]]:gap-x-2
              `,
            )}
          >
            {section.blocks.map(({ item, keywords }) => (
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
        ))}
        {nestingNote && (
          <p className="mx-1 mt-2 text-xs text-quanta-pigeon">{nestingNote}</p>
        )}
      </Command.List>
    </Command>
  );
}
