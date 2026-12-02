import { type ReactNode, useEffect, useRef, useState } from 'react';
import { VisuallyHidden } from 'react-aria';
import {
  DropIndicator,
  TooltipTrigger,
  useDragAndDrop,
  DialogTrigger,
} from 'react-aria-components';
import { useFetcher, useLoaderData, useNavigate } from 'react-router';
import { useDebounceCallback, useMediaQuery } from 'usehooks-ts';
import {
  Button,
  Pagination,
  Container,
  Breadcrumbs,
  Breadcrumb,
  MenuTrigger,
  SearchField,
  Table,
  Tooltip,
  TableHeader,
  Column,
  TableBody,
  Row,
  Cell,
} from '@plone/quanta';
import {
  EditIcon,
  MoreoptionsIcon,
  PasteIcon,
  CopyIcon,
  CutIcon,
  BinIcon,
  RowafterIcon,
  RowbeforeIcon,
} from '@plone/icons';
import type { ArrayElement, Brain } from '@plone/types';

import Topbar from '../Topbar';
import { ContentsCell } from '../ContentsCell/ContentsCell';
import { TableIndexesPopover } from '../TableIndexesPopover/TableIndexesPopover';
import { RearrangePopover } from '../RearrangePopover/RearrangePopover';
import { ContentsActions } from '../ContentsActions';
import type { ContentsLoaderType } from '../../routes/contents';
import { useTranslation } from 'react-i18next';
import { useContentsContext } from '../../providers/contents';
import { clipboardKey } from '../../config/constants';
import { ContentsDropZone } from './ContentsDropZone';
import { type TableIndexes } from '../../types';

import { type ToastItem } from '@plone/layout/config/toast';

type ContentsColumn = {
  id: keyof Brain | '_actions';
  name: ReactNode;
  isRowHeader: boolean;
  width: number | '1fr';
};

/**
 * Screen readers don't hear the column header when the focus is on a cell,
 * because the whole row is interactive for drag and drop: describe each cell
 * by its header. React Aria doesn't pass `aria-describedby` on to the cells,
 * so it's set on the elements, with the id that React Aria gives the headers.
 * A header that holds a control, like the drag, selection and actions ones,
 * is not a label: its cells are left alone.
 */
function describeCellsByColumnHeaders(table: HTMLTableElement | null) {
  const headers = table?.tHead?.rows[0]?.cells;
  if (!table || !headers) return;
  for (const body of table.tBodies) {
    for (const row of body.rows) {
      for (const cell of row.cells) {
        const header = headers[cell.cellIndex];
        if (header?.id && !header.querySelector('button, input')) {
          cell.setAttribute('aria-describedby', header.id);
        } else {
          cell.removeAttribute('aria-describedby');
        }
      }
    }
  }
}

type ContentsRow = {
  id: string;
  textValue: string;
} & Partial<Record<ContentsColumn['id'], ReactNode>>;

interface ContentsTableProps {
  pathname: string;
  // objectActions: ActionsResponse['object'];
  title: string;
  // loading: boolean;
  // canPaste: boolean;
  // items: Brain[];
  indexes: TableIndexes;
  onSelectIndex: (index: string) => void;
  sortItems: (index: string) => void;
  // cut: (item?: object) => Promise<void>;
  // copy: (item?: object) => Promise<void>;
  // paste: () => Promise<void>;
  // orderItem: (id: string, delta: number) => Promise<void>;
  // moveToTop: (index: number) => Promise<void>;
  // moveToBottom: (index: number) => Promise<void>;
}

/**
 * A table showing the contents of an object.
 *
 * It has a toolbar for interactions with the items and a searchbar for filtering.
 * Items can be sorted by drag and drop.
 */
export function ContentsTable({
  pathname,
  // objectActions,
  // canPaste,
  // items,
  indexes: baseIndexes,
  onSelectIndex,
  sortItems,
  // cut,
  // copy,
  // paste,
  // orderItem,
  // moveToTop,
  // moveToBottom,
  // addableTypes,
}: ContentsTableProps) {
  const isMobileScreenSize = useMediaQuery('(max-width: 992px)', {
    initializeWithValue: false,
  });
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    selected,
    setSelected,
    setShowDelete,
    setItemsToDelete,
    setShowUpload,
    setShowRename,
    setShowWorkflow,
    setShowTags,
    setShowProperties,
    showToast,
  } = useContentsContext();
  const fetcher = useFetcher();
  const { content, search, searchableText, page, b_size } =
    useLoaderData<ContentsLoaderType>();
  // const addableTypes = content['@components'].types.filter(
  //   (type) => type.addable,
  // );
  const [currentPage, setCurrentPage] = useState<number>(Number(page));

  const { title = '' } = content;
  const { items = [] } = search;
  type Item = ArrayElement<typeof items>;

  const breadcrumbsItems = (
    content?.['@components']?.breadcrumbs.items ?? []
  ).map((item) => ({
    '@id': `/@@contents${item['@id']}`,
    title: item.title,
  }));
  const breadcrumbsRoot = content?.['@components']?.breadcrumbs.root ?? '';
  const breadcrumbsRootItem = {
    '@id': `/@@contents${breadcrumbsRoot}`,
    title: 'Home',
  };

  const breadcrumbs = [breadcrumbsRootItem, ...breadcrumbsItems];

  // const folderContentsActions = objectActions.find(
  //   (action) => action.id === 'folderContents',
  // );

  // if (!folderContentsActions) {
  //   // TODO current volto returns the Unauthorized component here
  //   // it would be best if the permissions check was done at a higher level
  //   // and this remained null
  //   return null;
  // }

  // TODO "id" is a reserved key for table rows, so we cannot add the "ID" column at this time
  const indexes = {
    ...baseIndexes,
    order: baseIndexes.order.filter((index) => index !== 'id'),
    values: Object.fromEntries(
      Object.entries(baseIndexes.values).filter(([key]) => key !== 'id'),
    ),
  };

  const deleteItem = (item?: Item | null) => {
    setShowDelete(true);
    setItemsToDelete(item ? new Set([item]) : selected);
  };

  const openUpload = () => {
    setShowUpload(true);
  };

  const openRename = () => setShowRename(true);
  const openWorkflow = () => setShowWorkflow(true);
  const openTags = () => setShowTags(true);
  const openProperties = () => setShowProperties(true);

  const orderItem = async (id: string, delta: number | 'bottom' | 'top') => {
    await fetcher.submit(
      {
        path: pathname,
        obj_id: id,
        delta,
      },
      {
        method: 'PATCH',
        encType: 'application/json',
        action: `/@@contents/@order`,
      },
    );
  };

  // The item moved to the top or bottom, until the listing reloads: then a
  // toast tells sighted and screen reader users where it went, and the row
  // is highlighted for a while.
  const pendingMove = useRef<{
    item: Item;
    position: 'top' | 'bottom';
  } | null>(null);
  const [movedItemId, setMovedItemId] = useState<string | null>(null);

  useEffect(() => {
    if (!movedItemId) return;
    const timeout = setTimeout(() => setMovedItemId(null), 3000);
    return () => clearTimeout(timeout);
  }, [movedItemId]);

  const moveTo = (item: Item, position: 'top' | 'bottom') => {
    pendingMove.current = { item, position };
    return orderItem(item.id, position);
  };
  const moveToBottom = (item: Item) => moveTo(item, 'bottom');
  const moveToTop = (item: Item) => moveTo(item, 'top');

  /********* CLIPBOARD ************* */
  type ClipboardType = {
    action: 'cut' | 'copy' | null;
    source: string[];
    expiration: number;
    items: any[];
  };

  const showClipboardActionToast = (data: ClipboardType, toastConfig: any) => {
    const l = data?.items?.length;
    if (l > 0) {
      const title = l > 1 ? undefined : data.items[0].title;

      const toastContent: ToastItem = data.action
        ? toastConfig[data.action]
        : null;

      if (toastContent) {
        showToast({
          title: t(toastContent.title, {
            count: l,
            title,
          }),
          icon: toastContent.icon,
        });
      }
    }
  };

  // TODO try making a custom hook for the clipboard
  const [clipboard, _setClipboard] = useState<ClipboardType>({
    action: null,
    source: [],
    expiration: 0,
    items: [],
  });

  useEffect(() => {
    try {
      const storedClipboard = localStorage.getItem(clipboardKey);
      if (storedClipboard) {
        const parsedClipboard = JSON.parse(storedClipboard);
        if (parsedClipboard.expiration < Date.now()) {
          localStorage.removeItem(clipboardKey);
        } else if (
          parsedClipboard &&
          typeof parsedClipboard === 'object' &&
          'action' in parsedClipboard &&
          Array.isArray(parsedClipboard.source)
        ) {
          _setClipboard(parsedClipboard);
        } else {
          localStorage.removeItem(clipboardKey);
        }
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Error reading clipboard from localStorage:', error);
      localStorage.removeItem(clipboardKey);
    }
  }, []);

  const setClipboard: typeof _setClipboard = (value: any) => {
    _setClipboard(value);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(clipboardKey, JSON.stringify(value));
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error('Error saving clipboard to localStorage:', error);
        localStorage.removeItem(clipboardKey);
      }
    }

    // show toast
    if (value.action) {
      showClipboardActionToast(value, {
        copy: {
          title: 'contents.actions.copied',
          icon: <CopyIcon />,
        },
        cut: {
          title: 'contents.actions.cutted',
          icon: <CutIcon />,
        },
      });
    }
    // TODO when do we clean the clipboard?
  };

  /********** ACTIONS ********* */
  const cut = (item?: Brain) => {
    const items = item ? [item] : [...selected];
    const paths = items.map((i) => i['@id']);

    setClipboard({
      action: 'cut',
      source: paths,
      items,
      expiration: Date.now() + 24 * 60 * 60 * 1000, // 24 hours expiration
    });
    setSelected('none');
  };

  const copy = (item?: Brain) => {
    const items = item ? [item] : [...selected];
    const paths = items.map((i) => i['@id']);

    setClipboard({
      action: 'copy',
      source: paths,
      items,
      expiration: Date.now() + 24 * 60 * 60 * 1000, // 24 hours expiration
    });

    setSelected('none');
  };

  const canPaste = clipboard.action !== null && clipboard.source.length > 0;

  const paste = async () => {
    await fetcher.submit(clipboard, {
      method: 'POST',
      encType: 'application/json',
      action: `/@@contents/@paste${pathname}`,
    });
    // TODO when do we clean the clipboard?
  };

  // handle actions response. Handle fetcher state. Toast success on paste, delete
  useEffect(() => {
    if (fetcher.state === 'submitting' || fetcher.state == 'loading') {
      // TODO: handle loading state, show something like a dimmer while operation is in progress
    } else if (fetcher.state == 'idle') {
      // La richiesta è terminata.
      const data = fetcher.data;

      if (pendingMove.current) {
        const { item, position } = pendingMove.current;
        pendingMove.current = null;
        showToast({
          title: t(`contents.actions.moved_to_${position}`, {
            title: item.title,
          }),
          icon: position === 'top' ? <RowbeforeIcon /> : <RowafterIcon />,
        });
        setMovedItemId(item['@id']);
      }

      // Show toast for copy+paste and cut+paste
      showClipboardActionToast(data, {
        copy: {
          title: 'contents.actions.pasted',
          icon: <PasteIcon />,
        },
        cut: {
          title: 'contents.actions.pasted',
          icon: <PasteIcon />,
        },
        delete: {
          title: 'contents.actions.deleted',
          icon: <BinIcon />,
        },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.state]);

  /******************* TABLE ITEMS ************** */
  const columns: ContentsColumn[] = [
    {
      id: 'title',
      name: t('contents.indexes.title'),
      isRowHeader: true,
      width: '1fr' as const,
    },
    ...(!isMobileScreenSize
      ? indexes.order
          .filter((index) => indexes.values[index].selected)
          .map((index) => ({
            // Catalog index names are metadata columns of the brain
            id: index as keyof Brain,
            // TODO: use translation
            name: indexes.values[index].label,
            isRowHeader: false,
            width: '1fr' as const,
          }))
      : []),
    {
      id: '_actions',
      isRowHeader: false,
      width: 54,
      name: !isMobileScreenSize ? (
        <DialogTrigger>
          <TooltipTrigger>
            <Button
              variant="icon"
              className="actions-cell-header"
              aria-label={t('contents.indexes.select_columns')}
            >
              <MoreoptionsIcon />
            </Button>
            <Tooltip placement="bottom">
              {t('contents.indexes.select_columns')}
            </Tooltip>
          </TooltipTrigger>
          <TableIndexesPopover
            indexes={indexes}
            onSelectIndex={onSelectIndex}
          />
        </DialogTrigger>
      ) : canPaste ? (
        <TooltipTrigger>
          <Button
            variant="icon"
            className="contents-action-trigger paste"
            onPress={paste}
            aria-label={t('contents.actions.paste')}
          >
            <PasteIcon />
          </Button>
          <Tooltip>{t('contents.actions.paste')}</Tooltip>
        </TooltipTrigger>
      ) : null,
    },
  ];

  const rows = items.map((item, itemIndex) =>
    columns.reduce<ContentsRow>(
      (cells, column) => ({
        ...cells,
        [column.id]: (
          <ContentsCell
            item={item}
            column={column.id}
            indexes={indexes}
            onMoveToBottom={() => moveToBottom(item)}
            onMoveToTop={() => moveToTop(item)}
            onCut={() => cut(item)}
            onCopy={() => copy(item)}
            onDelete={async () => deleteItem(item)}
          />
        ),
      }),
      {
        id: item['@id'],
        // Automatic textValue generation does not work
        // because the title column is a ReactNode and not a string
        textValue: item.title,
      },
    ),
  );

  const { dragAndDropHooks } = useDragAndDrop({
    // With a single row there is nowhere to move it.
    isDisabled: isMobileScreenSize || selected.size > 1 || rows.length <= 1,
    getItems: (keys) =>
      [...keys].map((key) => ({
        'text/plain': key.toString(),
      })),
    // A line between the rows shows where the dragged row will land, for
    // mouse and keyboard drags alike.
    renderDropIndicator: (target) => (
      <DropIndicator
        target={target}
        className={({ isDropTarget }) =>
          isDropTarget
            ? `
              outline-1 outline-quanta-sapphire outline-solid
              forced-colors:outline-[Highlight]
            `
            : ''
        }
      />
    ),
    onReorder(e) {
      if (e.keys.size !== 1) {
        showToast({
          title: t('contents.error'),
          description: t('contents.rearrange.error'),
        });
        return;
      }
      const target = [...e.keys][0];
      if (target === e.target.key) return;

      const item = items.find((item) => item['@id'] === target);
      if (!item) return;

      const initialPosition = rows.findIndex((row) => row.id === item['@id']);
      if (initialPosition === -1) return;

      const finalPosition = rows.findIndex((row) => row.id === e.target.key);

      let delta = finalPosition - initialPosition;
      if (delta > 0 && e.target.dropPosition === 'before') delta -= 1;
      if (delta < 0 && e.target.dropPosition === 'after') delta += 1;

      if (delta !== 0) {
        orderItem(item.id, delta);
      }
    },
  });

  //search input and debounce it
  const [searchInput, setSearchInput] = useState(searchableText ?? '');

  const debouncedSearchableText = useDebounceCallback((text: string) => {
    setSelected('none');
    const params = new URLSearchParams(window.location.search);
    if (text) {
      params.set('SearchableText', text);
    } else {
      params.delete('SearchableText');
    }
    params.delete('page');
    const querystring = params.size > 0 ? '?' + params.toString() : '';
    navigate(`/@@contents${pathname}${querystring}`);
  }, 500);

  useEffect(() => {
    if ((searchableText ?? '') !== searchInput) {
      debouncedSearchableText(searchInput);
    }
  }, [debouncedSearchableText, searchInput, searchableText]);

  //pagination change

  const onPageChange = (page: number) => {
    setCurrentPage(page);
    setSelected('none');
    const path = window.location.pathname;
    const params = new URLSearchParams(window.location.search);
    if (page > 0) {
      params.set('page', page.toString());
    } else {
      params.delete('page');
    }
    const querystring = params.size > 0 ? '?' + params.toString() : '';
    navigate(`${path}${querystring}`);
  };

  const tableSectionRef = useRef<HTMLElement>(null);
  // React Aria renders the rows after this component, and the rows and the
  // columns change: describe the cells whenever the table changes.
  useEffect(() => {
    const section = tableSectionRef.current;
    if (!section) return;
    const describe = () =>
      describeCellsByColumnHeaders(section.querySelector('table'));
    describe();
    const observer = new MutationObserver(describe);
    observer.observe(section, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  return (
    <ContentsDropZone>
      <Container
        width="layout"
        className="folder-contents min-h-dvh"
        // aria-live="polite"
      >
        <article
          id="content"
          className={`
            mx-auto px-4 pt-6 pb-8
            lg:px-8 lg:pt-10
          `}
        >
          <Topbar>
            <div className="title-block flex min-w-0 flex-col">
              <Breadcrumbs items={breadcrumbs} className="contents-breadcrumbs">
                {(item) => (
                  <Breadcrumb
                    id={item['@id']}
                    href={item['@id']}
                    separator={
                      <span aria-hidden className="text-quanta-pigeon">
                        /
                      </span>
                    }
                    className={`
                      text-xs leading-[18px] font-medium
                      [&_a]:text-quanta-sapphire [&_a]:no-underline
                      [&_a:hover]:underline
                    `}
                  >
                    {item.title}
                  </Breadcrumb>
                )}
              </Breadcrumbs>
              <h1 className="truncate text-2xl leading-[30px] font-bold">
                {title}
              </h1>
            </div>
            <div
              className={`
                ms-auto flex shrink-0 grow basis-0 flex-wrap-reverse items-center justify-end gap-4
                self-end
                lg:flex-nowrap
              `}
            >
              {!isMobileScreenSize && (
                <ContentsActions
                  upload={openUpload}
                  rename={openRename}
                  workflow={openWorkflow}
                  tags={openTags}
                  properties={openProperties}
                  cut={cut}
                  copy={copy}
                  paste={paste}
                  deleteItem={deleteItem}
                  canPaste={canPaste}
                />
              )}
              <SearchField
                name="SearchableText"
                placeholder={t('contents.actions.filter')}
                value={searchInput ?? ''}
                onChange={setSearchInput}
                aria-label={t('contents.actions.filter')}
                className={`
                  w-full
                  sm:w-60 sm:shrink-0
                `}
              />
            </div>
          </Topbar>
          <section className="contents-table" ref={tableSectionRef}>
            {/* Screen readers hear how many items match, also when the filter
                changes. It counts every match, not only this page's. */}
            <VisuallyHidden>
              <span role="status" aria-live="polite">
                {t('contents.results.number', { count: search.items_total })}
              </span>
            </VisuallyHidden>
            {rows?.length > 0 ? (
              <>
                <Table
                  className="max-h-none overflow-visible rounded-none border-0"
                  aria-label={t('contents.results.contents_of', { title })}
                  selectionMode={!isMobileScreenSize ? 'multiple' : undefined}
                  selectedKeys={[...selected].map((s) => s['@id'])}
                  onSelectionChange={setSelected}
                  dragAndDropHooks={dragAndDropHooks}
                >
                  <TableHeader
                    columns={[...columns]}
                    dragColumnWidth={42}
                    className={`
                      static rounded-none border-b-quanta-smoke bg-quanta-air backdrop-blur-none
                    `}
                    dragColumnHeader={
                      <MenuTrigger placement="bottom start">
                        <TooltipTrigger>
                          <Button
                            variant="icon"
                            className="drag-cell-header"
                            aria-label={t('contents.rearrange.by')}
                          >
                            <EditIcon size="sm" />
                          </Button>
                          <Tooltip placement="bottom">
                            {t('contents.rearrange.by')}
                          </Tooltip>
                        </TooltipTrigger>
                        <RearrangePopover
                          indexes={indexes.values}
                          sortItems={sortItems}
                        />
                      </MenuTrigger>
                    }
                  >
                    {(column) => (
                      <Column
                        isRowHeader={column.isRowHeader}
                        width={column.width}
                        minWidth={column.id === '_actions' ? 54 : 120}
                        className={`
                          h-15 text-xs leading-[18px] font-medium text-quanta-sapphire
                          ${
                            // The header wrapper adds px-2, the body cells
                            // px-3: px-1 lines the header button up with
                            // the row buttons.
                            column.id === '_actions' ? 'px-1' : ''
                          }
                        `}
                      >
                        {column.name}
                      </Column>
                    )}
                  </TableHeader>
                  <TableBody items={rows}>
                    {(row) => (
                      <Row
                        columns={[...columns]}
                        textValue={row.textValue}
                        className={`
                          text-quanta-space
                          selected:bg-quanta-arctic selected:text-quanta-space
                          selected:hover:bg-quanta-arctic
                          dragging:opacity-50
                          [&_[slot=drag]]:text-quanta-dolphin
                          [&_[slot=drag]_svg]:size-4.5
                          [&_[slot=drag][data-disabled]]:text-quanta-silver
                          ${
                            row.id === movedItemId
                              ? `
                                bg-quanta-banana
                                forced-colors:outline-2 forced-colors:-outline-offset-2
                                forced-colors:outline-[Highlight] forced-colors:outline-solid
                              `
                              : ''
                          }
                        `}
                      >
                        {(column) => (
                          <Cell
                            className={`
                              h-15 px-3 py-0
                              [--selected-border:var(--color-quanta-smoke)]
                            `}
                          >
                            {row[column.id]}
                          </Cell>
                        )}
                      </Row>
                    )}
                  </TableBody>
                </Table>

                <Pagination
                  totalPages={Math.ceil(search.items_total / b_size)}
                  currentPage={currentPage}
                  onPageChange={(page) => onPageChange(page)}
                  className="mt-6 justify-end"
                />
              </>
            ) : (
              <div className="empty-state py-16">
                <div className="text-center text-xl text-quanta-pigeon">
                  {t('contents.results.no_results')}
                </div>
              </div>
            )}
          </section>
        </article>
      </Container>
    </ContentsDropZone>
  );
}
