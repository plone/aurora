import * as React from 'react';

import type { TranslateFunction } from '../editor/plugins/i18n';
import {
  getBlockGroups,
  getSectionId,
  sortByBlocksOrder,
  translateTitle,
  type SlashMenuGroup,
  type SlashMenuItem,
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
 * The sections of the list: the most used blocks, and the groups of the menu, in
 * the order of `config.blocks.groupBlocksOrder`. While filtering, all the blocks are in one, in the menu's own order,
 * so what a search finds first doesn't depend on the sections.
 */
export const getBlockMenuSections = (
  groups: SlashMenuGroup[],
  { filtering, t }: { filtering: boolean; t: TranslateFunction },
): BlockMenuSection[] => {
  const blocks = groups.flatMap(({ group, label, items }) =>
    items.map((item) => ({
      group,
      heading: label ?? group,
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

  const order = getBlockGroups();
  const mostUsedGroup = order.find(({ id }) => id === 'mostUsed');
  const mostUsed = mostUsedGroup
    ? sortByBlocksOrder(
        blocks.filter(({ item }) => item.mostUsed),
        ({ item }) => item.value,
      )
    : [];
  const rest = blocks.filter((block) => !mostUsed.includes(block));

  const sections: BlockMenuSection[] = [
    {
      key: 'mostUsed',
      heading: translateTitle(mostUsedGroup?.title, t),
      tiles: true,
      blocks: mostUsed,
    },
    ...[...new Set(rest.map(({ group }) => group))].map((group) => {
      const own = rest.filter((block) => block.group === group);
      return {
        key: getSectionId(group),
        heading: own[0].heading,
        blocks: own,
      };
    }),
  ];
  // The groups that the registry doesn't list go last.
  const getPlace = ({ key }: BlockMenuSection) => {
    const place = order.findIndex(({ id }) => id === key);
    return place === -1 ? order.length : place;
  };

  return sections
    .filter((section) => section.blocks.length > 0)
    .sort((a, b) => getPlace(a) - getPlace(b));
};

/**
 * The item that an arrow key goes to, from the highlighted one. Up and down go
 * through every item in the list's order, which is the one screen readers
 * read, and never skip any, although the items are in columns. Left and right
 * do too, but only without a text in the filter: they move the caret in it.
 */
export const getItemForKey = (
  event: React.KeyboardEvent,
  items: HTMLElement[],
  current: HTMLElement | undefined,
) => {
  if (
    !current ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  ) {
    return undefined;
  }
  const isRtl = () => getComputedStyle(current).direction === 'rtl';
  const isEmpty =
    !(event.target instanceof HTMLInputElement) || event.target.value === '';

  let step = 0;
  if (event.key === 'ArrowDown') step = 1;
  else if (event.key === 'ArrowUp') step = -1;
  else if (event.key === 'ArrowRight' && isEmpty) step = isRtl() ? -1 : 1;
  else if (event.key === 'ArrowLeft' && isEmpty) step = isRtl() ? 1 : -1;

  if (!step) return undefined;
  const next = items[items.indexOf(current) + step];
  // Up and down stop at the ends, in both lists.
  return next ?? (event.key.match(/Up|Down/) ? current : undefined);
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
