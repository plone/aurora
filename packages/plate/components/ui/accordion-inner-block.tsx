import * as React from 'react';

import type { RenderNodeWrapper, PlateElementProps } from 'platejs/react';

import { PlusIcon } from 'lucide-react';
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
import { insertInnerBlockAt } from '../editor/plugins/accordion/inner-block-transforms';
import { ACCORDION_PANEL_CONTENT_KEY } from '../editor/plugins/accordion/types';
import { useTranslation } from '../editor/plugins/i18n';
import { Button } from './button';

/*
 * The blocks of an accordion panel get an insert point before them, and an
 * empty text block holding the caret says how to choose another block. They
 * have no toolbar of their own: the keyboard (Alt+Shift+↑ and ↓, Esc, Delete)
 * and the host's settings act on them, as in a word processor.
 */

const keepSelection = (event: React.MouseEvent) => {
  // The buttons act on the editor without moving its selection.
  event.preventDefault();
};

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
 * point, by its key. Only one "+ Block" shows at a time, and the one under
 * the pointer wins over the one of the panel that holds the selection.
 */
export type AccordionPointer = { panel: string | null; insert: string | null };

export const NO_POINTER: AccordionPointer = { panel: null, insert: null };

export const AccordionPointerContext =
  React.createContext<AccordionPointer>(NO_POINTER);

/**
 * A mask for an insert point's line: a gap in its middle, where its button
 * is. Set it as `--insert-line-mask` on the insert point.
 */
export const INSERT_LINE_MASK =
  '[--insert-line-mask:linear-gradient(to_right,#000_calc(50%-3rem),transparent_calc(50%-3rem),transparent_calc(50%+3rem),#000_calc(50%+3rem))]';

/** The key of an insert point, unique in its accordion. */
export const insertPointKey = (contentPath: Path, index: number) =>
  `block:${contentPath.join('.')}:${index}`;

export function InsertBlockPoint({
  contentPath,
  index,
  label,
  visible,
  className,
  buttonClassName = `
    opacity-0
    group-hover/insert-block:opacity-40
    active:opacity-100
  `,
}: {
  contentPath: Path;
  index: number;
  label: string;
  visible: boolean;
  className?: string;
  /**
   * Classes of the button. By default it's hidden, faint while hovered, and
   * fully shown while pressed or focused with the keyboard.
   */
  buttonClassName?: string;
}) {
  const editor = useEditorRef();
  const { t } = useTranslation();
  if (!visible) return null;

  return (
    <div
      contentEditable={false}
      data-accordion-insert={insertPointKey(contentPath, index)}
      className={cn(
        `
          group/insert-block relative flex h-3.5 items-center justify-center select-none
          before:absolute before:inset-x-0 before:top-1/2 before:border-t-2 before:border-primary
          before:[mask-image:var(--insert-line-mask)] before:opacity-0 before:transition-opacity
          hover:before:opacity-20
          has-[button:active]:before:opacity-100 has-[button:focus-visible]:before:opacity-100
          has-[button:hover]:before:opacity-40
        `,
        INSERT_LINE_MASK,
        className,
      )}
    >
      {/*
        The line stops short of the button, so it never shows through it
        while the button fades. The button's own background fades with it,
        so nothing covers the outline of a selected block once it's gone.
      */}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={cn(
          `
            relative z-10 h-6 rounded-full bg-[var(--block-accordion-background,var(--background))]
            px-2.5 text-xs transition-opacity
            focus-visible:opacity-100
          `,
          buttonClassName,
        )}
        aria-label={label}
        onMouseDown={keepSelection}
        onClick={() => insertInnerBlockAt(editor, contentPath, index)}
      >
        <PlusIcon aria-hidden="true" />
        {t('plate.accordion.block', { defaultValue: 'Block' })}
      </Button>
    </div>
  );
}

function InnerBlock(props: PlateElementProps) {
  const { children, element } = props;
  const editor = useEditorRef();
  const { t } = useTranslation();
  const { accordionActive, blockPath, contentPath, index, selected } =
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
              defaultValue: 'Type text, or / for other blocks',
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
