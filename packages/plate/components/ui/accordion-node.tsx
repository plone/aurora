import * as React from 'react';

import { NodeApi, PathApi, type Path, type TElement } from 'platejs';
import type { PlateElementProps } from 'platejs/react';

import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  CopyIcon,
  PlusIcon,
  SlidersHorizontalIcon,
  Trash2Icon,
} from 'lucide-react';
import {
  PlateElement,
  useEditorRef,
  useEditorSelector,
  usePluginOption,
  useReadOnly,
} from 'platejs/react';

import { getFocusableControls } from '../../lib/focusable';
import { cn } from '../../lib/utils';
import { AccordionEditorPlugin } from '../editor/plugins/accordion/accordion-editor-plugin';
import {
  duplicatePanel,
  insertAccordionPanel,
  moveCaretOutOfAccordion,
  movePanel,
  removePanel,
  setAllPanelsOpen,
  setPanelOpen,
  setSettingsTarget,
} from '../editor/plugins/accordion/editor-transforms';
import { getAccordionOptions } from '../editor/plugins/accordion/options';
import type {
  TAccordionElement,
  TAccordionPanelElement,
} from '../editor/plugins/accordion/types';
import { findAccordionNodePath } from '../editor/plugins/accordion/find-path';
import { usePlateHost } from '../editor/plate-host-context';
import {
  AccordionPointerContext,
  InsertBlockPoint,
  insertPointKey,
  NO_POINTER,
  type AccordionPointer,
} from './accordion-inner-block';
import { BlockSettingsTrigger, useSettingsTarget } from './block-settings';
import { useTranslation } from '../editor/plugins/i18n';
import { BlockInnerContainer } from './block-inner-container';
import {
  AccordionPanelContext,
  AccordionRenderProvider,
} from './accordion-node-static';
import { usePanelCollapse } from './use-panel-collapse';
import { Button } from './button';

/*
 * The accordion in the editor. While editing, every panel opens and closes on
 * its own, and the controls to add panels show while the selection is in the
 * accordion or the accordion is chosen, such as with a click on its label.
 */

/** Whether the selection is inside the node at `path`. */
const useSelectionInside = (path: Path) => {
  const key = path.join('.');
  return useEditorSelector(
    (editor) => {
      const selection = editor.selection;
      return (
        !!selection &&
        PathApi.isAncestor(path, selection.anchor.path) &&
        PathApi.isAncestor(path, selection.focus.path)
      );
    },
    // `key` stands for `path`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
};

/**
 * Whether the user chose the accordion or one of its panels, such as with a
 * click on its label, so its settings show.
 */
const useAccordionChosen = (accordion: TAccordionElement) => {
  const target = useSettingsTarget();
  const id = (target as { id?: string } | null)?.id;
  if (!target || !id) return false;
  if (target.type === 'accordion') return id === accordion.id;
  if (target.type === 'accordion_panel') {
    return accordion.children.some((panel) => panel.id === id);
  }
  return false;
};

/**
 * Follows what the pointer is over in the accordion: a panel and an insert
 * point. It's read from the DOM, with one listener for the whole accordion.
 */
const useAccordionPointer = () => {
  const [pointer, setPointer] = React.useState<AccordionPointer>(NO_POINTER);
  const onMouseOver = (event: React.MouseEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    const next: AccordionPointer = {
      panel:
        target.closest<HTMLElement>('[data-accordion-panel-id]')?.dataset
          .accordionPanelId ?? null,
      insert:
        target.closest<HTMLElement>('[data-accordion-insert]')?.dataset
          .accordionInsert ?? null,
    };
    setPointer((current) =>
      current.panel === next.panel && current.insert === next.insert
        ? current
        : next,
    );
  };
  const onMouseLeave = () => setPointer(NO_POINTER);
  return { pointer, onMouseOver, onMouseLeave };
};

/**
 * The position of a panel in its accordion, from the panel or one of its
 * children. It's read from the editor on every change, so it stays right when
 * other panels are added, moved or removed.
 */
const usePanelPosition = (element: TElement, depth: 0 | 1) => {
  const position = useEditorSelector(
    (editor) => {
      const path = findAccordionNodePath(editor, element);
      if (!path || path.length < 1 + depth) return '';
      const panelPath = depth ? PathApi.parent(path) : path;
      const accordion = editor.api.node(PathApi.parent(panelPath))?.[0] as
        TElement | undefined;
      return `${panelPath.join('.')}:${accordion?.children.length ?? 0}`;
    },
    [element, depth],
  );
  const [pathKey, total] = position.split(':');
  const panelPath = pathKey ? pathKey.split('.').map(Number) : [];
  return {
    panelPath,
    accordionPath: panelPath.slice(0, -1),
    index: panelPath.at(-1) ?? 0,
    total: Number(total) || 0,
  };
};

const usePanelOpen = (panelId: string) => {
  const closedPanels = usePluginOption(AccordionEditorPlugin, 'closedPanels');
  return !closedPanels?.[panelId];
};

const keepSelection = (event: React.MouseEvent) => {
  // The buttons act on the editor without moving its selection.
  event.preventDefault();
};

/*
 * The text around an accordion is part of the editor, which Tab reaches only
 * once. Tab from the accordion's last control goes on to the settings in the
 * host's sidebar, if it shows any (Tab from the last of them comes back to
 * the text after the accordion), and otherwise puts the caret in the block
 * after the accordion. Shift+Tab from its first control puts the caret at the
 * end of the block before it.
 */
const useTabOutOfAccordion = (path: Path) => {
  const editor = useEditorRef();
  const { settingsContainer } = usePlateHost();
  return (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Tab' || event.defaultPrevented) return;
    const target = event.target as HTMLElement;
    if (target.isContentEditable) return;
    const controls = getFocusableControls(event.currentTarget);
    const edge = event.shiftKey ? controls[0] : controls.at(-1);
    if (target !== edge) return;
    if (!event.shiftKey) {
      const settings = settingsContainer?.();
      const first = settings ? getFocusableControls(settings)[0] : undefined;
      if (first) {
        event.preventDefault();
        first.focus();
        return;
      }
    }
    if (
      moveCaretOutOfAccordion(editor, path, event.shiftKey ? 'before' : 'after')
    ) {
      event.preventDefault();
    }
  };
};

/**
 * A mask for the line of the "+ Panel" insert point: a gap in its middle,
 * where its button is.
 */
const INSERT_LINE_MASK =
  '[--insert-line-mask:linear-gradient(to_right,#000_calc(50%-3rem),transparent_calc(50%-3rem),transparent_calc(50%+3rem),#000_calc(50%+3rem))]';

function InsertPanelButton({
  accordionPath,
  index,
  label,
  className,
  onHover,
}: {
  accordionPath: Path;
  index: number;
  label: string;
  className?: string;
  /**
   * The button shows only while the pointer is over its insert point, such
   * as between two panels. Pointer only: the last panel's insert point and
   * the settings add panels from the keyboard.
   */
  onHover?: boolean;
}) {
  const { t } = useTranslation();
  const editor = useEditorRef();

  return (
    <div
      contentEditable={false}
      data-accordion-insert={`panel:${index}`}
      className={cn(
        `
          group/insert relative flex h-6 items-center justify-center justify-self-stretch
          select-none
          before:absolute before:inset-x-0 before:top-1/2 before:border-t-2 before:border-primary
          before:[mask-image:var(--insert-line-mask)] before:opacity-0 before:transition-opacity
          hover:before:opacity-40
          has-[button:focus-visible]:before:opacity-100 has-[button:hover]:before:opacity-100
        `,
        // The line stops short of the button, so it never shows through it
        // while the button fades out.
        INSERT_LINE_MASK,
        className,
      )}
    >
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={cn(
          'relative z-10 h-6 rounded-full px-2.5 text-xs',
          // It fades in, and goes at once when the pointer leaves, so
          // nothing shows through it while it fades out.
          onHover &&
            `
              opacity-0 transition-none
              group-hover/insert:opacity-100 group-hover/insert:transition-opacity
            `,
        )}
        aria-label={label}
        tabIndex={onHover ? -1 : undefined}
        onMouseDown={keepSelection}
        onClick={() => insertAccordionPanel(editor, accordionPath, index)}
      >
        <PlusIcon aria-hidden="true" />
        {t('plate.accordion.panel', { defaultValue: 'Panel' })}
      </Button>
    </div>
  );
}

export function AccordionElement(props: PlateElementProps<TAccordionElement>) {
  const { children, editor, element, path } = props;
  const { t } = useTranslation();
  const readOnly = useReadOnly();
  const active = useSelectionInside(path);
  const chosen = useAccordionChosen(element);
  // Its controls show while it holds the selection, and while it's chosen.
  const showControls = active || chosen;
  const { pointer, onMouseOver, onMouseLeave } = useAccordionPointer();
  const onKeyDown = useTabOutOfAccordion(path);
  // A press on the accordion's frame, outside its panels, selects it. The
  // caret stays where it is, as for the accordion's buttons.
  const onMouseDown = (event: React.MouseEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    const isFrame =
      target === event.currentTarget ||
      target.hasAttribute('data-accordion-frame') ||
      (target.parentElement === event.currentTarget &&
        target.classList.contains('block-inner-container'));
    if (isFrame) {
      event.preventDefault();
      setSettingsTarget(editor, { type: 'accordion', id: element.id });
    }
  };

  return (
    <PlateElement
      {...props}
      attributes={{
        ...props.attributes,
        'data-exclusive': element.exclusive === false ? 'false' : 'true',
        ...(active ? { 'data-active': 'true' } : {}),
        ...(readOnly
          ? {}
          : { onKeyDown, onMouseDown, onMouseOver, onMouseLeave }),
      }}
    >
      <BlockInnerContainer
        className={cn(
          !readOnly &&
            `
              outline-1 -outline-offset-1 outline-transparent
              hover:outline-primary/30
            `,
          !readOnly && showControls && 'outline-primary/60 outline-dashed',
        )}
      >
        <AccordionPointerContext.Provider value={pointer}>
          {!readOnly && (
            <div
              contentEditable={false}
              data-accordion-frame=""
              className={`
                flex min-h-8 items-center justify-between gap-2 justify-self-stretch select-none
              `}
            >
              <BlockSettingsTrigger
                target={{ type: 'accordion', id: element.id }}
                label={t('plate.accordion.accordionSettings', {
                  defaultValue: 'Accordion settings',
                })}
                variant="outline"
                size="sm"
                className="h-7 rounded-full px-3 text-xs font-normal text-muted-foreground"
              >
                {t('plate.accordion.label', { defaultValue: 'Accordion' })}
              </BlockSettingsTrigger>
              {showControls && (
                <div className="flex gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 rounded-full text-xs"
                    onMouseDown={keepSelection}
                    onClick={() => setAllPanelsOpen(editor, path, true)}
                  >
                    {t('plate.accordion.expandAll', {
                      defaultValue: 'Expand all',
                    })}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 rounded-full text-xs"
                    onMouseDown={keepSelection}
                    onClick={() => setAllPanelsOpen(editor, path, false)}
                  >
                    {t('plate.accordion.collapseAll', {
                      defaultValue: 'Collapse all',
                    })}
                  </Button>
                </div>
              )}
            </div>
          )}
          <AccordionRenderProvider value={element}>
            {children}
          </AccordionRenderProvider>
          {!readOnly && showControls && (
            <InsertPanelButton
              accordionPath={path}
              index={element.children.length}
              className="h-10"
              label={t('plate.accordion.addPanelAtEnd', {
                defaultValue: 'Add a panel at the end',
              })}
            />
          )}
        </AccordionPointerContext.Provider>
      </BlockInnerContainer>
    </PlateElement>
  );
}

export function AccordionPanelElement(
  props: PlateElementProps<TAccordionPanelElement>,
) {
  const { children, element } = props;
  const { t } = useTranslation();
  const readOnly = useReadOnly();
  const open = usePanelOpen(element.id);
  const { accordionPath, index, panelPath } = usePanelPosition(element, 0);
  const active = useSelectionInside(panelPath);

  return (
    <PlateElement
      {...props}
      className={cn(
        props.className,
        'group/panel block-accordion__panel',
        !readOnly && 'relative',
      )}
      attributes={{
        ...props.attributes,
        'data-open': open ? 'true' : 'false',
        'data-accordion-panel-id': element.id,
        ...(active ? { 'data-active': 'true' } : {}),
      }}
    >
      {/* Between two panels, the pointer finds an insert point. */}
      {!readOnly && index > 0 && panelPath.length > 0 && (
        <InsertPanelButton
          accordionPath={accordionPath}
          index={index}
          onHover
          className="absolute inset-x-0 -top-1.5 z-20 h-3"
          label={t('plate.accordion.insertPanelBetween', {
            defaultValue:
              'Insert a panel between panels {{before}} and {{after}}',
            before: index,
            after: index + 1,
          })}
        />
      )}
      <AccordionPanelContext panel={element}>{children}</AccordionPanelContext>
    </PlateElement>
  );
}

function PanelActions({
  panelId,
  panelPath,
  index,
  total,
}: {
  panelId: string;
  panelPath: Path;
  index: number;
  total: number;
}) {
  const editor = useEditorRef();
  const { t } = useTranslation();
  const actions = [
    {
      key: 'up',
      icon: ArrowUpIcon,
      label: t('plate.accordion.movePanelUp', {
        defaultValue: 'Move panel up',
      }),
      disabled: index === 0,
      onClick: () => movePanel(editor, panelPath, -1),
    },
    {
      key: 'down',
      icon: ArrowDownIcon,
      label: t('plate.accordion.movePanelDown', {
        defaultValue: 'Move panel down',
      }),
      disabled: index === total - 1,
      onClick: () => movePanel(editor, panelPath, 1),
    },
    {
      key: 'duplicate',
      icon: CopyIcon,
      label: t('plate.accordion.duplicatePanel', {
        defaultValue: 'Duplicate panel',
      }),
      disabled: false,
      onClick: () => duplicatePanel(editor, panelPath),
    },
    {
      key: 'delete',
      icon: Trash2Icon,
      label: t('plate.accordion.deletePanel', {
        defaultValue: 'Delete panel',
      }),
      disabled: total < 2,
      onClick: () => removePanel(editor, panelPath),
    },
  ];

  return (
    <span
      contentEditable={false}
      className={`
        flex shrink-0 items-center opacity-0 transition-opacity select-none
        group-focus-within/panel:opacity-100
        group-hover/panel:opacity-100
        group-data-[active=true]/panel:opacity-100
      `}
    >
      {actions.map(({ key, icon: Icon, label, disabled, onClick }) => (
        <Button
          key={key}
          type="button"
          variant="ghost"
          size="icon"
          className={cn(
            `
              size-10 text-muted-foreground
              hover:text-foreground
            `,
            key === 'delete' && 'hover:text-destructive',
          )}
          aria-label={label}
          title={label}
          disabled={disabled}
          onMouseDown={keepSelection}
          onClick={onClick}
        >
          <Icon aria-hidden="true" className="size-[18px]" />
        </Button>
      ))}
      <BlockSettingsTrigger
        target={{ type: 'accordion_panel', id: panelId }}
        label={t('plate.accordion.panelSettings', {
          defaultValue: 'Panel settings',
        })}
        className={`
          size-10 text-muted-foreground
          hover:text-foreground
        `}
      >
        <SlidersHorizontalIcon aria-hidden="true" className="size-[18px]" />
      </BlockSettingsTrigger>
    </span>
  );
}

export function AccordionPanelTitleElement(props: PlateElementProps) {
  const { children, editor, element } = props;
  const { t } = useTranslation();
  const readOnly = useReadOnly();
  const { index, panelPath, total } = usePanelPosition(element, 1);
  const panel = (
    panelPath.length > 0 ? editor.api.node(panelPath)?.[0] : undefined
  ) as TAccordionPanelElement | undefined;
  const panelId = panel?.id ?? '';
  const open = usePanelOpen(panelId);
  const { headingLevel } = getAccordionOptions(editor);

  // The element, not `path`: the path can be stale for a render after a
  // panel before this one is removed.
  const text = NodeApi.string(element);
  const blockCount = panel?.children[1]?.children.length ?? 0;
  const titleOrUntitled =
    text ||
    t('plate.accordion.untitledPanelLower', {
      defaultValue: 'untitled panel',
    });

  return (
    <PlateElement
      {...props}
      as={`h${headingLevel}`}
      className={cn(
        props.className,
        'block-accordion__heading flex items-center gap-2',
      )}
    >
      <span className="block-accordion__title relative min-w-0 flex-1 py-2">
        {children}
        {!text && !readOnly && (
          <span
            contentEditable={false}
            aria-hidden="true"
            className={`
              pointer-events-none absolute inset-y-2 left-0 font-medium text-muted-foreground
              select-none
            `}
          >
            {t('plate.accordion.untitledPanel', {
              defaultValue: 'Untitled panel',
            })}
          </span>
        )}
      </span>
      {!open && (
        <span
          contentEditable={false}
          className="text-sm font-normal whitespace-nowrap text-muted-foreground select-none"
        >
          {blockCount === 1
            ? t('plate.accordion.oneBlock', { defaultValue: '1 block' })
            : t('plate.accordion.blocks', {
                defaultValue: '{{count}} blocks',
                count: blockCount,
              })}
        </span>
      )}
      {!readOnly && panel && panelPath.length > 0 && (
        <PanelActions
          panelId={panel.id}
          panelPath={panelPath}
          index={index}
          total={total}
        />
      )}
      {!readOnly && panel && (
        <Button
          contentEditable={false}
          type="button"
          variant="ghost"
          size="icon"
          className="size-10 shrink-0"
          aria-expanded={open}
          aria-controls={`accordion-editor-${panelId}-content`}
          aria-label={
            open
              ? t('plate.accordion.collapsePanel', {
                  defaultValue: 'Collapse {{title}}',
                  title: titleOrUntitled,
                })
              : t('plate.accordion.expandPanel', {
                  defaultValue: 'Expand {{title}}',
                  title: titleOrUntitled,
                })
          }
          onMouseDown={keepSelection}
          onClick={() => setPanelOpen(editor, panelPath, !open)}
        >
          <ChevronDownIcon
            aria-hidden="true"
            className={cn(
              `
                size-5 transition-transform
                motion-reduce:transition-none
              `,
              open && 'rotate-180',
            )}
          />
        </Button>
      )}
    </PlateElement>
  );
}

export function AccordionPanelContentElement(props: PlateElementProps) {
  const { editor, element } = props;
  const { t } = useTranslation();
  const readOnly = useReadOnly();
  const { panelPath } = usePanelPosition(element, 1);
  const panel = (
    panelPath.length > 0 ? editor.api.node(panelPath)?.[0] : undefined
  ) as TAccordionPanelElement | undefined;
  const panelId = panel?.id ?? '';
  const open = usePanelOpen(panelId);
  const title =
    panelPath.length > 0 ? editor.api.string([...panelPath, 0]) : '';
  const panelActive = useSelectionInside(panelPath);
  const pointer = React.useContext(AccordionPointerContext);
  const endKey = insertPointKey([...panelPath, 1], element.children.length);

  // One block insert point at a time, and the pointer wins: the one under
  // the pointer, grey over a panel, or else the one of the panel with the
  // selection.
  const shown = pointer.insert
    ? pointer.insert === endKey
    : pointer.panel
      ? pointer.panel === panelId
      : panelActive;
  // Grey, and blue while the panel holds the selection or it's hovered.
  const endTone =
    panelActive || pointer.insert === endKey ? 'primary' : 'muted';

  // Closed panels animate closed and stay findable, as in the published view.
  const panelKey = panelPath.join('.');
  usePanelCollapse(
    () => editor.api.toDOMNode(element),
    open,
    () => {
      if (panelKey) setPanelOpen(editor, panelKey.split('.').map(Number), true);
    },
  );

  return (
    <PlateElement
      {...props}
      className={cn(props.className, 'block-accordion__content')}
      attributes={{
        ...props.attributes,
        id: `accordion-editor-${panelId}-content`,
      }}
    >
      {props.children}
      {!readOnly && panelPath.length > 0 && (
        <InsertBlockPoint
          contentPath={[...panelPath, 1]}
          index={element.children.length}
          visible
          className="h-9"
          shown={shown ? 'always' : 'hover'}
          tone={endTone}
          label={t('plate.accordion.addBlockToPanel', {
            defaultValue: 'Add a block to “{{title}}”',
            title:
              title ||
              t('plate.accordion.untitledPanel', {
                defaultValue: 'Untitled panel',
              }),
          })}
        />
      )}
    </PlateElement>
  );
}
