import * as React from 'react';

import type { Path } from 'platejs';

import {
  AddIcon,
  ArrowdownIcon,
  ArrowupIcon,
  BinIcon,
  CopyIcon,
} from '@plone/icons';
import { GridList, GridListItem, Switch, TextField } from '@plone/quanta';
import { DropIndicator, useDragAndDrop, type Key } from 'react-aria-components';
import { useEditorRef } from 'platejs/react';

import { announce } from '../../lib/announce';
import { cn } from '../../lib/utils';
import {
  getAnchorPlaceholder,
  isAnchorTaken,
  slugify,
} from '../editor/plugins/accordion/anchor';
import {
  duplicatePanel,
  insertAccordionPanel,
  movePanel,
  removePanel,
  reorderPanel,
  setPanelOpen,
  setSettingsTarget,
} from '../editor/plugins/accordion/editor-transforms';
import {
  ACCORDION_PANEL_KEY,
  type TAccordionElement,
  type TAccordionPanelElement,
} from '../editor/plugins/accordion/types';
import { useTranslation } from '../editor/plugins/i18n';
import type { NodeSettingsProps } from '../editor/plugins/block-settings';
import { SettingsBreadcrumb } from './block-settings';
import {
  BlockThemeSetting,
  offersNativeBlockTheme,
} from './block-theme-picker';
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
      <SettingsBreadcrumb path={path} />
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

      {offersNativeBlockTheme(editor as any, accordion, path) && (
        <SettingsSection
          title={t('plate.blockThemes.styling', { defaultValue: 'Styling' })}
        >
          <BlockThemeSetting node={accordion} path={path} />
        </SettingsSection>
      )}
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
  React.useEffect(() => setAnchorDraft(panel.anchor ?? ''), [panel.anchor]);
  const anchorTaken = isAnchorTaken(editor, panel.id, panel.anchor ?? '');
  const anchorTakenMessage = t('plate.accordion.anchorTaken', {
    defaultValue: 'Another panel already uses this anchor. Choose another one.',
  });

  if (!accordion) return null;

  return (
    <div className="flex flex-col gap-4">
      <SettingsBreadcrumb path={path} />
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
/** The accordion's settings form, as its selection level declares it. */
export function AccordionSettingsLevelForm({ node, path }: NodeSettingsProps) {
  return (
    <AccordionSettings accordion={node as TAccordionElement} path={path} />
  );
}

/** A panel's settings form, as its selection level declares it. */
export function PanelSettingsLevelForm({ node, path }: NodeSettingsProps) {
  return <PanelSettings panel={node as TAccordionPanelElement} path={path} />;
}
