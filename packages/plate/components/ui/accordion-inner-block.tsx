import * as React from 'react';

import type { RenderNodeWrapper, PlateElementProps } from 'platejs/react';

import {
  ElementApi,
  KEYS,
  NodeApi,
  PathApi,
  type Path,
  type TElement,
} from 'platejs';
import { useEditorRef, useEditorSelector } from 'platejs/react';

import { cn } from '../../lib/utils';
import { findAccordionNodePath } from '../editor/plugins/accordion/find-path';
import { ACCORDION_PANEL_CONTENT_KEY } from '../editor/plugins/accordion/types';
import {
  getInsertTargetAt,
  isEmptyParagraph,
} from '../editor/plugins/block-insert/transforms';
import { useTranslation } from '../editor/plugins/i18n';
import { InsertPoint, type InsertPointProps } from './insert-point';

/*
 * The blocks of an accordion panel get an insert point before them, and an
 * empty text block holding the caret says how to choose another block. They
 * have no toolbar of their own: the keyboard (Alt+Shift+↑ and ↓, Esc, Delete)
 * and the host's settings act on them, as in a word processor.
 */

/** The position of a block of a panel, read from the editor's value. */
const useInnerBlockPosition = (element: TElement) => {
  const position = useEditorSelector(
    (editor) => {
      const path = findAccordionNodePath(editor, element);
      if (!path) return '';
      const content = editor.api.node(PathApi.parent(path))?.[0] as
        TElement | undefined;
      const selection = editor.selection;
      const selected =
        !!selection &&
        PathApi.isAncestor(path, selection.anchor.path) &&
        PathApi.isAncestor(path, selection.focus.path);
      const accordionPath = path.slice(0, -3);
      const accordionActive =
        !!selection && PathApi.isAncestor(accordionPath, selection.anchor.path);
      return [
        path.join('.'),
        content?.children.length ?? 0,
        selected ? 1 : 0,
        accordionActive ? 1 : 0,
      ].join(':');
    },
    [element],
  );
  const [pathKey, total, selected, accordionActive] = position.split(':');
  const blockPath: Path = pathKey ? pathKey.split('.').map(Number) : [];
  return {
    blockPath,
    contentPath: blockPath.slice(0, -1),
    index: blockPath.at(-1) ?? 0,
    total: Number(total) || 0,
    selected: selected === '1',
    accordionActive: accordionActive === '1',
  };
};

/**
 * What the pointer is over in an accordion: a panel, by its id, and an insert
 * point, by its key. Only one block insert point shows at a time, and the one
 * under the pointer wins over the one of the panel that holds the selection.
 */
export type AccordionPointer = { panel: string | null; insert: string | null };

export const NO_POINTER: AccordionPointer = { panel: null, insert: null };

export const AccordionPointerContext =
  React.createContext<AccordionPointer>(NO_POINTER);

/** The key of an insert point, unique in its accordion. */
export const insertPointKey = (contentPath: Path, index: number) =>
  `block:${contentPath.join('.')}:${index}`;

export function InsertBlockPoint({
  contentPath,
  index,
  label,
  visible,
  className,
  tone,
  shown,
}: {
  contentPath: Path;
  index: number;
  label: string;
  visible: boolean;
  className?: string;
  tone?: InsertPointProps['tone'];
  shown?: InsertPointProps['shown'];
}) {
  const editor = useEditorRef();
  if (!visible) return null;

  return (
    <InsertPoint
      data-accordion-insert={insertPointKey(contentPath, index)}
      className={cn('relative z-10 h-3.5', className)}
      tone={tone}
      shown={shown}
      label={label}
      getTarget={() => getInsertTargetAt(editor, [...contentPath, index])}
    />
  );
}

/** Whether the selection is inside the node at `path`. */
export const useSelectionInside = (path: Path) => {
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
 * The insert point at the end of a panel: after its last block or, when
 * that's an empty line, above it, as the block chosen takes its place.
 */
export function EndInsertPoint({
  panelPath,
  index,
  className,
}: {
  panelPath: Path;
  index: number;
  className?: string;
}) {
  const editor = useEditorRef();
  const { t } = useTranslation();
  const panelActive = useSelectionInside(panelPath);
  const pointer = React.useContext(AccordionPointerContext);
  const contentPath = [...panelPath, 1];
  const key = insertPointKey(contentPath, index);
  const panelId = (editor.api.node(panelPath)?.[0] as { id?: string })?.id;
  const titlePath = [...panelPath, 0];
  const title = editor.api.node(titlePath) && editor.api.string(titlePath);

  // One block insert point at a time, and the pointer wins: the one under
  // the pointer, grey over a panel, or else the one of the panel with the
  // selection.
  const shown = pointer.insert
    ? pointer.insert === key
    : pointer.panel
      ? pointer.panel === panelId
      : panelActive;

  return (
    <InsertBlockPoint
      contentPath={contentPath}
      index={index}
      visible
      className={className}
      shown={shown ? 'always' : 'hover'}
      // Grey, and blue while the panel holds the selection or it's hovered.
      tone={panelActive || pointer.insert === key ? 'primary' : 'muted'}
      label={t('plate.accordion.addBlockToPanel', {
        defaultValue: 'Add a block to “{{title}}”',
        title:
          title ||
          t('plate.accordion.untitledPanel', {
            defaultValue: 'Untitled panel',
          }),
      })}
    />
  );
}

function InnerBlock(props: PlateElementProps) {
  const { children, element } = props;
  const editor = useEditorRef();
  const { t } = useTranslation();
  const { accordionActive, blockPath, contentPath, index, selected, total } =
    useInnerBlockPosition(element);

  if (blockPath.length === 0) return <>{children}</>;

  // The panel's title names the insert points: several panels can be open.
  const titlePath = [...blockPath.slice(0, -2), 0];
  // An empty text block holding the caret says how to choose another block.
  const showPlaceholder =
    selected &&
    element.type === KEYS.p &&
    !(element as { listStyleType?: string }).listStyleType &&
    NodeApi.string(element) === '' &&
    !element.children.some(
      (child) => ElementApi.isElement(child) && child.type === KEYS.slashInput,
    );
  const panelTitle =
    (editor.api.node(titlePath) && editor.api.string(titlePath)) ||
    t('plate.accordion.untitledPanel', { defaultValue: 'Untitled panel' });

  return (
    <div
      className="relative"
      data-accordion-block=""
      {...(selected ? { 'data-selected': 'true' } : {})}
    >
      {index === total - 1 && isEmptyParagraph(editor, element) ? (
        <EndInsertPoint panelPath={contentPath.slice(0, -1)} index={index} />
      ) : (
        <InsertBlockPoint
          contentPath={contentPath}
          index={index}
          visible={accordionActive}
          label={
            index === 0
              ? t('plate.accordion.insertBlockAtTop', {
                  defaultValue: 'Insert a block at the top of “{{title}}”',
                  title: panelTitle,
                })
              : t('plate.accordion.insertBlockBetween', {
                  defaultValue:
                    'Insert a block between block {{before}} and {{after}} of “{{title}}”',
                  before: index,
                  after: index + 1,
                  title: panelTitle,
                })
          }
        />
      )}
      <div className="relative">
        {children}
        {showPlaceholder && (
          <span
            contentEditable={false}
            aria-hidden="true"
            className={`
              pointer-events-none absolute top-0 left-0 py-1 text-muted-foreground select-none
            `}
          >
            {t('plate.accordion.textPlaceholder', {
              defaultValue: 'Type text, or / to insert a block',
            })}
          </span>
        )}
      </div>
    </div>
  );
}

/** Wraps the blocks of an accordion panel with their insert point. */
export const AccordionInnerBlockWrapper: RenderNodeWrapper = ({
  editor,
  path,
}) => {
  if (editor.dom?.readOnly || !path || path.length < 2) return;
  const parent = editor.api.node(PathApi.parent(path))?.[0];
  if (
    !ElementApi.isElement(parent) ||
    parent.type !== ACCORDION_PANEL_CONTENT_KEY
  ) {
    return;
  }

  // eslint-disable-next-line react/display-name
  return (props) => <InnerBlock {...props} />;
};
