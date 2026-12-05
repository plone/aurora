import * as React from 'react';

import type { Path, TElement } from 'platejs';

import { createPortal } from 'react-dom';
import { PLONE_BLOCK_TYPE } from '@plone/helpers';
import {
  AddIcon,
  ArrowdownIcon,
  ArrowupIcon,
  BinIcon,
  CopyIcon,
} from '@plone/icons';
import { GridList, GridListItem, Switch, TextField } from '@plone/quanta';
import { DropIndicator, useDragAndDrop, type Key } from 'react-aria-components';
import {
  useEditorRef,
  useEditorSelection,
  useEditorSelector,
  usePluginOption,
} from 'platejs/react';

import { announce } from '../../lib/announce';
import { getFocusableControls } from '../../lib/focusable';
import { cn } from '../../lib/utils';
import { usePlateHost } from '../editor/plate-host-context';
import { AccordionEditorPlugin } from '../editor/plugins/accordion/accordion-editor-plugin';
import {
  getAnchorPlaceholder,
  isAnchorTaken,
  slugify,
} from '../editor/plugins/accordion/anchor';
import {
  duplicatePanel,
  findAccordionEntry,
  getCurrentAccordionEntry,
  getSettingsEntry,
  getSettingsTarget,
  insertAccordionPanel,
  moveCaretOutOfAccordion,
  movePanel,
  PAGE_SETTINGS_TARGET,
  removePanel,
  reorderPanel,
  setPanelOpen,
  setSettingsTarget,
  type AccordionNodeSettingsTarget,
} from '../editor/plugins/accordion/editor-transforms';
import {
  getBlockLabel,
  getInnerBlockEntry,
  isInnerBlockPath,
  moveInnerBlock,
  removeInnerBlock,
} from '../editor/plugins/accordion/inner-block-transforms';
import {
  ACCORDION_KEY,
  ACCORDION_PANEL_KEY,
  type TAccordionElement,
  type TAccordionPanelElement,
} from '../editor/plugins/accordion/types';
import { useTranslation } from '../editor/plugins/i18n';
import { Button } from './button';
import { Popover, PopoverContent, PopoverTrigger } from './popover';
import {
  SettingsAction,
  SettingsActions,
  SettingsSection,
} from './settings-controls';

/*
 * The settings of an accordion and of its panels. They render in the host's
 * settings container, such as a sidebar, when `PlateEditor` gets one, and in a
 * popover next to the accordion otherwise.
 */

const hintClass = 'text-xs text-muted-foreground';

const blocksLabel = (
  count: number,
  t: ReturnType<typeof useTranslation>['t'],
) =>
  count === 1
    ? t('plate.accordion.oneBlock', { defaultValue: '1 block' })
    : t('plate.accordion.blocks', { defaultValue: '{{count}} blocks', count });

const crumbClass =
  'rounded-sm px-1 py-0.5 text-primary underline-offset-2 hover:underline';

/** The first level of the breadcrumbs: the page, which Esc also reaches. */
function PageCrumb() {
  const editor = useEditorRef();
  const { t } = useTranslation();
  return (
    <>
      <li>
        <button
          type="button"
          className={crumbClass}
          onClick={() =>
            setSettingsTarget(editor, { type: PAGE_SETTINGS_TARGET })
          }
        >
          {t('plate.accordion.pageCrumb', { defaultValue: 'Page' })}
        </button>
      </li>
      <li aria-hidden="true" className="text-muted-foreground">
        ›
      </li>
    </>
  );
}

/** What the sidebar shows at the page level: how to choose a level. */
export function PageSettingsHint() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-4">
      <nav
        aria-label={t('plate.accordion.selection', {
          defaultValue: 'Selection',
        })}
      >
        <ol className="flex flex-wrap items-center gap-1 text-sm">
          <li>
            <span aria-current="true" className="px-1 font-semibold">
              {t('plate.accordion.pageCrumb', { defaultValue: 'Page' })}
            </span>
          </li>
        </ol>
      </nav>
      <p className={hintClass}>
        {t('plate.accordion.pageHint', {
          defaultValue:
            "Click the accordion's frame or its label, a panel header or a block to see its settings here.",
        })}
      </p>
    </div>
  );
}

/**
 * Page › Accordion › Panel “…”: the levels above what the settings show.
 */
export function AccordionBreadcrumb({
  accordion,
  panel,
}: {
  accordion: TAccordionElement;
  panel?: { node: TAccordionPanelElement; title: string };
}) {
  const editor = useEditorRef();
  const { t } = useTranslation();
  const accordionLabel = t('plate.accordion.label', {
    defaultValue: 'Accordion',
  });

  return (
    <nav
      aria-label={t('plate.accordion.selection', { defaultValue: 'Selection' })}
    >
      <ol className="flex flex-wrap items-center gap-1 text-sm">
        <PageCrumb />
        <li>
          {panel ? (
            <button
              type="button"
              className={crumbClass}
              onClick={() =>
                setSettingsTarget(editor, {
                  type: ACCORDION_KEY,
                  id: accordion.id,
                })
              }
            >
              {accordionLabel}
            </button>
          ) : (
            <span aria-current="true" className="px-1 font-semibold">
              {accordionLabel}
            </span>
          )}
        </li>
        {panel && (
          <>
            <li aria-hidden="true" className="text-muted-foreground">
              ›
            </li>
            <li>
              <span aria-current="true" className="px-1 font-semibold">
                {t('plate.accordion.panelCrumb', {
                  defaultValue: 'Panel “{{title}}”',
                  title:
                    panel.title ||
                    t('plate.accordion.untitled', {
                      defaultValue: 'Untitled',
                    }),
                })}
              </span>
            </li>
          </>
        )}
      </ol>
    </nav>
  );
}

function PanelOutline({
  accordion,
  accordionPath,
}: {
  accordion: TAccordionElement;
  accordionPath: Path;
}) {
  const editor = useEditorRef();
  const { t } = useTranslation();
  const panels = accordion.children as TAccordionPanelElement[];
  const indexOf = (key: Key) => panels.findIndex((panel) => panel.id === key);

  const { dragAndDropHooks } = useDragAndDrop({
    getItems: (keys) => [...keys].map((key) => ({ 'text/plain': String(key) })),
    onReorder: (event) => {
      const from = indexOf([...event.keys][0]);
      let to = indexOf(event.target.key);
      if (from < 0 || to < 0) return;
      if (event.target.dropPosition === 'after' && from > to) to += 1;
      if (event.target.dropPosition === 'before' && from < to) to -= 1;
      reorderPanel(editor, accordionPath, from, to);
    },
    renderDropIndicator: (target) => (
      <DropIndicator
        target={target}
        className={({ isDropTarget }) =>
          cn('h-0.5 rounded-full', isDropTarget && 'bg-quanta-sapphire')
        }
      />
    ),
  });

  return (
    <GridList
      aria-label={t('plate.accordion.panels', { defaultValue: 'Panels' })}
      dragAndDropHooks={dragAndDropHooks}
      onAction={(key) => {
        const index = indexOf(key);
        if (index < 0) return;
        setPanelOpen(editor, [...accordionPath, index], true);
        setSettingsTarget(editor, {
          type: ACCORDION_PANEL_KEY,
          id: String(key),
        });
      }}
    >
      {panels.map((panel: TAccordionPanelElement, index: number) => {
        const title =
          (panel.children[0]?.children ?? [])
            .map((leaf) => leaf.text)
            .join('') ||
          t('plate.accordion.untitledPanel', {
            defaultValue: 'Untitled panel',
          });
        const meta = [
          blocksLabel(panel.children[1]?.children.length ?? 0, t),
          panel.startOpen
            ? t('plate.accordion.opensOnLoad', {
                defaultValue: 'opens on load',
              })
            : '',
        ]
          .filter(Boolean)
          .join(' · ');
        return (
          <GridListItem
            key={panel.id}
            id={panel.id}
            textValue={`${index + 1}. ${title}`}
            className="cursor-pointer items-center"
          >
            {/* The meta goes below the title: sidebars are narrow. */}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate">
                {index + 1}. {title}
              </span>
              {meta && (
                <small className="truncate text-xs text-quanta-pigeon">
                  {meta}
                </small>
              )}
            </span>
          </GridListItem>
        );
      })}
    </GridList>
  );
}

export function AccordionSettings({
  accordion,
  path,
}: {
  accordion: TAccordionElement;
  path: Path;
}) {
  const editor = useEditorRef();
  const { t } = useTranslation();
  const panelCount = accordion.children.length;

  return (
    <div className="flex flex-col gap-4">
      <AccordionBreadcrumb accordion={accordion} />
      <div>
        <h2 className="text-lg font-semibold">
          {t('plate.accordion.label', { defaultValue: 'Accordion' })}
        </h2>
        <p className={hintClass}>
          {panelCount === 1
            ? t('plate.accordion.onePanel', { defaultValue: '1 panel' })
            : t('plate.accordion.panelCount', {
                defaultValue: '{{count}} panels',
                count: panelCount,
              })}
        </p>
      </div>

      <SettingsSection
        title={t('plate.accordion.panels', { defaultValue: 'Panels' })}
      >
        <PanelOutline accordion={accordion} accordionPath={path} />
        <div>
          <SettingsAction
            icon={<AddIcon />}
            onPress={() => insertAccordionPanel(editor, path, panelCount)}
          >
            {t('plate.accordion.addPanel', { defaultValue: 'Add panel' })}
          </SettingsAction>
        </div>
      </SettingsSection>

      <SettingsSection
        title={t('plate.accordion.behaviour', { defaultValue: 'Behaviour' })}
      >
        <Switch
          isSelected={accordion.exclusive !== false}
          description={t('plate.accordion.exclusiveHint', {
            defaultValue:
              'Applies to the published page. While editing, panels open and close independently so you can work on several at once.',
          })}
          onChange={(exclusive) =>
            editor.tf.setNodes({ exclusive }, { at: path })
          }
        >
          {t('plate.accordion.exclusive', {
            defaultValue: 'Only one panel open at a time',
          })}
        </Switch>
      </SettingsSection>
    </div>
  );
}

/** Replaces the text of a panel title. */
const setPanelTitle = (editor: any, panelPath: Path, text: string) => {
  const titlePath = [...panelPath, 0];
  editor.tf.withoutNormalizing(() => {
    editor.tf.delete({ at: editor.api.range(titlePath) });
    editor.tf.insertText(text, { at: editor.api.start(titlePath) });
  });
};

export function PanelSettings({
  panel,
  path,
}: {
  panel: TAccordionPanelElement;
  path: Path;
}) {
  const editor = useEditorRef();
  const { t } = useTranslation();

  const accordionPath = path.slice(0, -1);
  const accordion = editor.api.node(accordionPath)?.[0] as
    TAccordionElement | undefined;
  const index = path.at(-1) ?? 0;
  const total = accordion?.children.length ?? 1;
  const title = editor.api.string([...path, 0]);
  const blockCount = panel.children[1]?.children.length ?? 0;
  const placeholder = getAnchorPlaceholder(title, index);

  // The anchor is typed freely and becomes a slug when the field loses focus.
  const [anchorDraft, setAnchorDraft] = React.useState(panel.anchor ?? '');
  // Another panel's settings may show in the same form: its draft starts over.
  React.useEffect(
    () => setAnchorDraft(panel.anchor ?? ''),
    [panel.id, panel.anchor],
  );
  const anchorTaken = isAnchorTaken(editor, panel.id, panel.anchor ?? '');
  const anchorTakenMessage = t('plate.accordion.anchorTaken', {
    defaultValue: 'Another panel already uses this anchor. Choose another one.',
  });

  if (!accordion) return null;

  return (
    <div className="flex flex-col gap-4">
      <AccordionBreadcrumb
        accordion={accordion}
        panel={{ node: panel, title }}
      />
      <div>
        <h2 className="text-lg font-semibold">
          {t('plate.accordion.panel', { defaultValue: 'Panel' })}
        </h2>
        <p className={hintClass}>
          {t('plate.accordion.panelPosition', {
            defaultValue: 'Panel {{position}} of {{total}} · {{blocks}}',
            position: index + 1,
            total,
            blocks: blocksLabel(blockCount, t),
          })}
        </p>
      </div>

      <TextField
        label={t('plate.accordion.title', { defaultValue: 'Title' })}
        value={title}
        placeholder={t('plate.accordion.untitledPanel', {
          defaultValue: 'Untitled panel',
        })}
        onChange={(value) => setPanelTitle(editor, path, value)}
      />

      <Switch
        isSelected={!!panel.startOpen}
        onChange={(startOpen) =>
          editor.tf.setNodes({ startOpen }, { at: path })
        }
      >
        {t('plate.accordion.startOpen', {
          defaultValue: 'Open when the page loads',
        })}
      </Switch>

      <TextField
        label={t('plate.accordion.anchor', { defaultValue: 'Link anchor' })}
        value={anchorDraft}
        placeholder={placeholder}
        description={t('plate.accordion.anchorHint', {
          defaultValue:
            'Links to #{{anchor}} open this panel and scroll to it.',
          anchor: panel.anchor || placeholder,
        })}
        isInvalid={anchorTaken}
        errorMessage={anchorTakenMessage}
        onChange={setAnchorDraft}
        onBlur={() => {
          const anchor = slugify(anchorDraft);
          setAnchorDraft(anchor);
          if (anchor !== panel.anchor) {
            editor.tf.setNodes({ anchor }, { at: path });
          }
          // The error shows below the field, and screen readers hear it.
          if (isAnchorTaken(editor, panel.id, anchor)) {
            announce(anchorTakenMessage);
          }
        }}
      />

      <SettingsSection
        title={t('plate.accordion.panelActions', {
          defaultValue: 'Panel actions',
        })}
      >
        <SettingsActions
          label={t('plate.accordion.panelPositionActions', {
            defaultValue: 'Position',
          })}
        >
          <SettingsAction
            icon={<ArrowupIcon />}
            isDisabled={index === 0}
            onPress={() => movePanel(editor, path, -1)}
          >
            {t('plate.accordion.moveUp', { defaultValue: 'Move up' })}
          </SettingsAction>
          <SettingsAction
            icon={<ArrowdownIcon />}
            isDisabled={index === total - 1}
            onPress={() => movePanel(editor, path, 1)}
          >
            {t('plate.accordion.moveDown', { defaultValue: 'Move down' })}
          </SettingsAction>
        </SettingsActions>
        <SettingsActions
          label={t('plate.accordion.panelActions', {
            defaultValue: 'Panel actions',
          })}
        >
          <SettingsAction
            icon={<CopyIcon />}
            onPress={() => duplicatePanel(editor, path)}
          >
            {t('plate.accordion.duplicate', { defaultValue: 'Duplicate' })}
          </SettingsAction>
          <SettingsAction
            icon={<BinIcon />}
            destructive
            isDisabled={total < 2}
            onPress={() => removePanel(editor, path)}
          >
            {t('plate.accordion.delete', { defaultValue: 'Delete' })}
          </SettingsAction>
        </SettingsActions>
        {total < 2 && (
          <p className={hintClass}>
            {t('plate.accordion.lastPanel', {
              defaultValue: 'An accordion keeps at least one panel.',
            })}
          </p>
        )}
      </SettingsSection>
    </div>
  );
}

/** The settings of an accordion or a panel, for its node. */
export function AccordionSettingsForm({
  node,
  path,
}: {
  node: TElement;
  path: Path;
}) {
  if (node.type === ACCORDION_KEY) {
    return (
      <AccordionSettings accordion={node as TAccordionElement} path={path} />
    );
  }
  if (node.type === ACCORDION_PANEL_KEY) {
    return <PanelSettings panel={node as TAccordionPanelElement} path={path} />;
  }
  return null;
}

/**
 * Renders the settings of the chosen accordion or panel in the host's
 * settings container. Without one, they open in popovers instead.
 */
export function AccordionSettingsHost() {
  const editor = useEditorRef();
  const { settingsContainer } = usePlateHost();
  // The chosen target lives in the plugin options, outside the editor value.
  const target = usePluginOption(AccordionEditorPlugin, 'settingsTarget');
  // A panel's settings show while the caret is in its title.
  const selection = useEditorSelection();
  const entry = useEditorSelector(
    (editor) => getSettingsEntry(editor),
    [target, selection],
  );

  // Tab reaches the settings from the accordion's last control. From the
  // last control of the settings container, Tab goes back to the text after
  // the accordion, and Shift+Tab from its first control goes back to the
  // accordion's last control.
  React.useEffect(() => {
    const container = settingsContainer?.();
    if (!container) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || event.defaultPrevented) return;
      const controls = getFocusableControls(container);
      const edge = event.shiftKey ? controls[0] : controls.at(-1);
      if (event.target !== edge) return;
      const accordion = getCurrentAccordionEntry(editor);
      if (!accordion) return;
      if (!event.shiftKey) {
        event.preventDefault();
        moveCaretOutOfAccordion(editor, accordion[1], 'after');
        return;
      }
      const element = editor.api.toDOMNode(accordion[0]);
      const last = element ? getFocusableControls(element).at(-1) : undefined;
      if (last) {
        event.preventDefault();
        last.focus();
      }
    };
    container.addEventListener('keydown', onKeyDown);
    return () => container.removeEventListener('keydown', onKeyDown);
  }, [editor, settingsContainer, entry]);

  // A block of a panel without settings of its own, such as text, shows its
  // place in the accordion and its actions. The host renders those of blocks
  // with settings, such as Plone blocks, around their settings form.
  const innerBlockKey = useEditorSelector(
    (ed) => {
      if (target) return '';
      const block = getInnerBlockEntry(ed);
      return block && block[0].type !== PLONE_BLOCK_TYPE
        ? block[1].join('.')
        : '';
    },
    [target, selection],
  );

  if (!settingsContainer) return null;
  const container = settingsContainer();
  if (!container) return null;

  let content: React.ReactNode = null;
  if (target?.type === PAGE_SETTINGS_TARGET) {
    content = <PageSettingsHint />;
  } else if (entry) {
    content = <AccordionSettingsForm node={entry[0]} path={entry[1]} />;
  } else if (innerBlockKey) {
    const path = innerBlockKey.split('.').map(Number);
    const block = editor.api.node(path)?.[0];
    content = (
      <>
        <InnerBlockSettingsHeader
          path={path}
          blockLabel={getBlockLabel(editor, block)}
        />
        <InnerBlockSettingsActions path={path} />
      </>
    );
  }
  if (!content) return null;

  return createPortal(
    <div className="p-4" data-accordion-settings="">
      {content}
    </div>,
    container,
  );
}

/**
 * Opens the settings of an accordion or a panel: in the host's settings
 * container when there is one, in a popover otherwise.
 */
export function AccordionSettingsTrigger({
  target,
  label,
  children,
  className,
  variant = 'ghost',
  size = 'icon',
}: {
  target: AccordionNodeSettingsTarget;
  label: string;
  children: React.ReactNode;
  className?: string;
  variant?: React.ComponentProps<typeof Button>['variant'];
  size?: React.ComponentProps<typeof Button>['size'];
}) {
  const editor = useEditorRef();
  const { settingsContainer } = usePlateHost();
  const [open, setOpen] = React.useState(false);
  const entry = useEditorSelector(
    (ed) => (open ? findAccordionEntry(ed, target) : undefined),
    [open, target.id, target.type],
  );

  const button = (
    <Button
      type="button"
      variant={variant}
      size={size}
      className={className}
      aria-label={label}
      title={label}
      onMouseDown={(event) => event.preventDefault()}
      onClick={
        settingsContainer ? () => setSettingsTarget(editor, target) : undefined
      }
    >
      {children}
    </Button>
  );

  if (settingsContainer) return button;

  // While the popover is open, its accordion or panel is the chosen one, as
  // in a host's sidebar.
  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) setSettingsTarget(editor, target);
    else {
      const current = getSettingsTarget(editor);
      if (current && 'id' in current && current.id === target.id) {
        setSettingsTarget(editor, null);
      }
    }
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>{button}</PopoverTrigger>
      <PopoverContent
        align="end"
        className="max-h-[70vh] w-96 overflow-y-auto"
        aria-label={label}
      >
        {entry && <AccordionSettingsForm node={entry[0]} path={entry[1]} />}
      </PopoverContent>
    </Popover>
  );
}

/**
 * The accordion or panel whose settings the user chose to see, if any. A
 * host hides a block's own settings meanwhile, since the accordion's take
 * their place.
 */
export const useAccordionSettingsTarget = () =>
  usePluginOption(AccordionEditorPlugin, 'settingsTarget');

/**
 * For a block inside an accordion panel: the levels above it (Accordion ›
 * Panel “…” › the block), its position in the panel, and an optional note.
 * A host renders it above the block's settings. It renders nothing for
 * blocks outside an accordion.
 */
export function InnerBlockSettingsHeader({
  path,
  blockLabel,
  note,
}: {
  path: Path;
  blockLabel: string;
  note?: string;
}) {
  const editor = useEditorRef();
  const { t } = useTranslation();
  const accordionPath = path.slice(0, -3);
  const panelPath = path.slice(0, -2);
  const accordion = (
    accordionPath.length > 0 ? editor.api.node(accordionPath)?.[0] : undefined
  ) as TAccordionElement | undefined;
  const panel = (
    panelPath.length > 0 ? editor.api.node(panelPath)?.[0] : undefined
  ) as TAccordionPanelElement | undefined;
  if (
    accordion?.type !== ACCORDION_KEY ||
    panel?.type !== ACCORDION_PANEL_KEY
  ) {
    return null;
  }

  const title = editor.api.string([...panelPath, 0]);
  const titleOrUntitled =
    title ||
    t('plate.accordion.untitledPanel', { defaultValue: 'Untitled panel' });
  const index = path.at(-1) ?? 0;
  const total = panel.children[1]?.children.length ?? 0;

  return (
    <div className="mb-4 flex flex-col gap-2" data-accordion-block-header="">
      <nav
        aria-label={t('plate.accordion.selection', {
          defaultValue: 'Selection',
        })}
      >
        <ol className="flex flex-wrap items-center gap-1 text-sm">
          <PageCrumb />
          <li>
            <button
              type="button"
              className={crumbClass}
              onClick={() =>
                setSettingsTarget(editor, {
                  type: ACCORDION_KEY,
                  id: accordion.id,
                })
              }
            >
              {t('plate.accordion.label', { defaultValue: 'Accordion' })}
            </button>
          </li>
          <li aria-hidden="true" className="text-muted-foreground">
            ›
          </li>
          <li>
            <button
              type="button"
              className={crumbClass}
              onClick={() =>
                setSettingsTarget(editor, {
                  type: ACCORDION_PANEL_KEY,
                  id: panel.id,
                })
              }
            >
              {t('plate.accordion.panelCrumb', {
                defaultValue: 'Panel “{{title}}”',
                title:
                  title ||
                  t('plate.accordion.untitled', { defaultValue: 'Untitled' }),
              })}
            </button>
          </li>
          <li aria-hidden="true" className="text-muted-foreground">
            ›
          </li>
          <li>
            <span aria-current="true" className="px-1 font-semibold">
              {blockLabel}
            </span>
          </li>
        </ol>
      </nav>
      <p className={hintClass}>
        {t('plate.accordion.blockPosition', {
          defaultValue: 'Block {{position}} of {{total}} in “{{title}}”',
          position: index + 1,
          total,
          title: titleOrUntitled,
        })}
      </p>
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
    </div>
  );
}

/**
 * For a block inside an accordion panel: Move up, Move down and Delete. A
 * host renders it below the block's settings. It renders nothing for blocks
 * outside an accordion.
 */
export function InnerBlockSettingsActions({ path }: { path: Path }) {
  const editor = useEditorRef();
  const { t } = useTranslation();
  // Read on every change, so the buttons follow the block's position.
  const total = useEditorSelector(
    (ed) =>
      isInnerBlockPath(ed, path)
        ? ((ed.api.parent(path)?.[0] as TElement | undefined)?.children
            .length ?? 0)
        : 0,
    [path.join('.')],
  );
  if (!total) return null;
  const index = path.at(-1) ?? 0;

  return (
    <SettingsSection
      title={t('plate.accordion.blockActions', {
        defaultValue: 'Block actions',
      })}
      className="mt-4"
    >
      <div className="contents" data-accordion-block-actions="">
        <SettingsActions
          label={t('plate.accordion.blockActions', {
            defaultValue: 'Block actions',
          })}
        >
          <SettingsAction
            icon={<ArrowupIcon />}
            isDisabled={index === 0}
            onPress={() => moveInnerBlock(editor, path, -1)}
          >
            {t('plate.accordion.moveUp', { defaultValue: 'Move up' })}
          </SettingsAction>
          <SettingsAction
            icon={<ArrowdownIcon />}
            isDisabled={index === total - 1}
            onPress={() => moveInnerBlock(editor, path, 1)}
          >
            {t('plate.accordion.moveDown', { defaultValue: 'Move down' })}
          </SettingsAction>
          <SettingsAction
            icon={<BinIcon />}
            destructive
            onPress={() => removeInnerBlock(editor, path)}
          >
            {t('plate.accordion.delete', { defaultValue: 'Delete' })}
          </SettingsAction>
        </SettingsActions>
      </div>
    </SettingsSection>
  );
}
