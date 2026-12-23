import * as React from 'react';

import { KEYS } from 'platejs';

import type { TranslateFunction } from '../editor/plugins/i18n';
import type {
  SlashMenuGroup,
  SlashMenuItem,
} from '../editor/plugins/slash-menu';

/*
 * What the lists of blocks to insert share: the one that the insert points
 * open (`BlockChooser`), and the one of "/" (`SlashInputElement`). They have
 * the same sections, look and arrow keys.
 */

type BlockMenuItem = {
  /** The key of the item's group, in the menu configuration. */
  group: string;
  heading: string;
  item: SlashMenuItem;
  /** What a search finds it by, besides its `value`. */
  keywords: string[];
};

type BlockMenuSection = {
  key: string;
  heading: string;
  /** Whether its blocks are tiles, and not rows. */
  tiles?: boolean;
  blocks: BlockMenuItem[];
};

/**
 * The Plone blocks go first, and the text blocks, which are quick to type,
 * last. The other groups stay between them, as the menu has them.
 */
const getPlace = (group: string) =>
  group === 'Blocks' ? 0 : group === 'Text blocks' ? 2 : 1;

/**
 * The sections of the list: the most used blocks, and then the groups of the
 * menu. While filtering, all the blocks are in one, in the menu's own order,
 * so what a search finds first doesn't depend on the sections.
 */
export const getBlockMenuSections = (
  groups: SlashMenuGroup[],
  { filtering, t }: { filtering: boolean; t: TranslateFunction },
): BlockMenuSection[] => {
  const blocks = groups.flatMap(({ group, label, items }) =>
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
  if (filtering) {
    return [
      {
        key: 'matching',
        heading: t('plate.blockInsert.matching', {
          defaultValue: 'Matching blocks',
        }),
        blocks,
      },
    ];
  }

  const sorted = [...blocks].sort(
    (a, b) => getPlace(a.group) - getPlace(b.group),
  );
  const isText = ({ item }: BlockMenuItem) => item.value === KEYS.p;
  const mostUsed = sorted
    .filter(({ item }) => item.mostUsed)
    // Text always comes first.
    .sort((a, b) => Number(isText(b)) - Number(isText(a)));
  const rest = sorted.filter((block) => !mostUsed.includes(block));

  return [
    {
      key: 'most-used',
      heading: t('plate.blockInsert.mostUsed', { defaultValue: 'Most used' }),
      tiles: true,
      blocks: mostUsed,
    },
    ...[...new Set(rest.map(({ group }) => group))].map((group) => {
      const own = rest.filter((block) => block.group === group);
      return { key: group, heading: own[0].heading, blocks: own };
    }),
  ].filter((section) => section.blocks.length > 0);
};

const DIRECTIONS = {
  ArrowDown: 'down',
  ArrowUp: 'up',
  ArrowLeft: 'left',
  ArrowRight: 'right',
} as const;

/**
 * The item that an arrow key goes to, from the highlighted one. The lists'
 * own keys follow the document's order, and the items are in columns. Left
 * and right also move the caret in the filter's text: they go to another
 * item only from the end of the text.
 */
export const getItemForKey = (
  event: React.KeyboardEvent,
  items: HTMLElement[],
  current: HTMLElement | undefined,
) => {
  const direction = DIRECTIONS[event.key as keyof typeof DIRECTIONS];
  if (
    !direction ||
    !current ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  ) {
    return undefined;
  }
  const from = current.getBoundingClientRect();
  const down = (item: HTMLElement) =>
    item.getBoundingClientRect().top - from.top;
  const right = (item: HTMLElement) =>
    item.getBoundingClientRect().left - from.left;
  const nearest = (among: HTMLElement[], by: (item: HTMLElement) => number) =>
    among.length > 0
      ? among.reduce((best, item) =>
          Math.abs(by(item)) < Math.abs(by(best)) ? item : best,
        )
      : undefined;

  if (direction === 'left' || direction === 'right') {
    const input = event.target;
    if (
      input instanceof HTMLInputElement &&
      (input.selectionStart !== input.value.length ||
        input.selectionEnd !== input.value.length)
    ) {
      return undefined;
    }
    const sign = direction === 'right' ? 1 : -1;
    return nearest(
      items.filter(
        (item) => Math.abs(down(item)) < 1 && right(item) * sign > 1,
      ),
      right,
    );
  }

  const sign = direction === 'down' ? 1 : -1;
  const closest = nearest(
    items.filter((item) => down(item) * sign > 1),
    down,
  );
  if (!closest) return undefined;
  // The rows don't all have the same columns: the nearest one.
  return nearest(
    items.filter((item) => Math.abs(down(item) - down(closest)) < 1),
    right,
  );
};

/** The props of the list, which tell whether it has more to show below. */
export const useHasMoreBelow = () => {
  // A state, and not a ref: a popover can render its list later.
  const [list, setList] = React.useState<HTMLDivElement | null>(null);
  const [hasMore, setHasMore] = React.useState(false);
  const update = React.useCallback(() => {
    if (!list) return;
    setHasMore(list.scrollHeight - list.scrollTop - list.clientHeight > 1);
  }, [list]);

  React.useEffect(() => {
    if (!list || typeof ResizeObserver === 'undefined') return;
    // The room for the list, and its content while filtering
    const observer = new ResizeObserver(update);
    observer.observe(list);
    if (list.firstElementChild) observer.observe(list.firstElementChild);
    return () => observer.disconnect();
  }, [list, update]);

  return {
    list,
    listProps: {
      ref: setList,
      onScroll: update,
      'data-more-below': hasMore || undefined,
    },
  };
};

/** The popover of a list, whose padding has the list's scrollbar. */
export const blockMenuPopoverClass = `
  w-90 max-w-[calc(100vw-1rem)] rounded-lg border border-quanta-smoke bg-popover p-3 shadow-xl
`;

/**
 * The list, in a `@container`. Its scrollbar is in the popover's padding, and
 * shows only while the pointer is over the list: the fade tells that there's
 * more. Its content is as wide as the container, also where scrollbars take
 * no room.
 */
export const blockMenuClass = `
  -mr-2.75 scroll-pb-10 overflow-x-hidden overflow-y-auto
  *:w-[100cqw]
  [scrollbar-color:transparent_transparent]
  [scrollbar-gutter:stable]
  [scrollbar-width:thin]
  hover:[scrollbar-color:var(--color-quanta-silver)_transparent]
  data-more-below:mask-b-from-[calc(100%-3rem)]
`;

export const blockMenuHeadingClass =
  'mx-1 mt-3 mb-1 text-xs text-quanta-pigeon';

export const getBlockMenuItemsClass = ({ tiles }: { tiles?: boolean }) =>
  tiles ? 'mt-2 grid grid-cols-4 gap-2' : 'grid grid-cols-2 gap-x-2';

/** `data-selected` is cmdk's highlighted item, `data-active-item` Ariakit's. */
export const getBlockMenuItemClass = ({ tiles }: { tiles?: boolean }) => `
  flex cursor-pointer items-center text-quanta-sapphire outline-none select-none
  hover:bg-quanta-arctic hover:text-quanta-sapphire
  data-[active-item=true]:bg-quanta-arctic data-[active-item=true]:text-quanta-sapphire
  data-[selected=true]:bg-quanta-arctic
  [&_svg]:shrink-0 [&_svg]:text-quanta-iron
  ${
    tiles
      ? `
        min-h-16 flex-col justify-center gap-1 rounded-md bg-quanta-snow p-1 text-center text-xs
        font-medium
        [&_svg]:size-5.5
      `
      : `
        min-h-10 gap-2.5 border-b border-quanta-smoke px-1.5 text-sm
        [&_svg]:size-4
      `
  }
`;

export const blockMenuNoteClass = 'mx-1 mt-2 text-xs text-quanta-pigeon';
