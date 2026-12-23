import * as React from 'react';

import { PlusIcon } from 'lucide-react';
import { PathApi } from 'platejs';
import { type PlateEditor, useEditorRef } from 'platejs/react';

import { cn } from '../../lib/utils';
import { prepareInsertAnimation } from '../editor/plugins/block-insert/animate-insertion';
import {
  insertChosenBlock,
  type InsertTarget,
} from '../editor/plugins/block-insert/transforms';
import { BlockChooser } from './block-chooser';
import { Popover, PopoverContent, PopoverTrigger } from './popover';

/*
 * An insert point: a line across the content with a round + in its middle,
 * where a new block goes. The top level of the page, the columns of a grid
 * and the panels of an accordion use it, so adding a block looks and works
 * the same everywhere: the + sits in the middle of the content, never in a
 * gutter outside it. The + opens the block chooser, and the block goes in
 * once it's chosen.
 */

const keepSelection = (event: React.MouseEvent) => {
  // The button acts on the editor without moving its selection first.
  event.preventDefault();
};

/*
 * The + grows from nothing, and the line grows from it to both sides. They
 * wait a little, so none flashes as the pointer crosses the page, and go at
 * once. `--insert-shown`, 0 or 1, drives both.
 */
const SHOWN = '[--insert-shown:1]';
const SHOWN_ON_HOVER = `
  [--insert-shown:0]
  hover:[--insert-delay:150ms] hover:[--insert-shown:1]
  has-[button:active]:[--insert-shown:1] has-[button:focus-visible]:[--insert-shown:1]
`;
const GROW = `
  opacity-(--insert-shown) transition-[scale,opacity] duration-300 ease-in-out
  motion-reduce:transition-none
`;

type InsertLineProps = Omit<
  React.ComponentProps<'div'>,
  'children' | 'onClick'
> & {
  label: string;
  /** What it adds, next to the +, when that isn't a block. */
  text?: string;
  onClick?: () => void;
  /** Whether its chooser is open. */
  open?: boolean;
  /** Wraps the button, as with the trigger of a popover. */
  wrapButton?: (button: React.ReactElement) => React.ReactNode;
  /**
   * `primary`: blue. `muted`: grey, and blue while hovered, for an insert
   * point that's always shown, such as the one under the last block.
   */
  tone?: 'primary' | 'muted';
  /**
   * `hover` shows it while the pointer is over it, or it's focused from the
   * keyboard. `touch` is `hover`, but always on a touch screen, which has no
   * hover. While its chooser is open, it always shows.
   */
  shown?: 'always' | 'hover' | 'touch';
  /** Classes of the button. */
  buttonClassName?: string;
  /** The button's tab index: -1 keeps it out of the Tab order. */
  buttonTabIndex?: number;
};

export type InsertPointProps = Omit<
  InsertLineProps,
  'text' | 'onClick' | 'open' | 'wrapButton'
> & {
  /** Where the block goes, read when the chooser opens and on a choice. */
  getTarget: () => InsertTarget | undefined;
};

/**
 * The look of an insert point: the line and the + in its middle. It's also
 * used on its own for what needs no choice, such as a panel of an accordion.
 */
export function InsertLine({
  label,
  text,
  onClick,
  open = false,
  wrapButton,
  tone = 'primary',
  shown = 'hover',
  className,
  buttonClassName,
  buttonTabIndex,
  ...props
}: InsertLineProps) {
  const muted = tone === 'muted' && !open;
  const line = cn(
    'h-0.5 flex-1 scale-x-(--insert-shown) rounded-full',
    GROW,
    // After the +, which it grows from.
    'delay-[calc(var(--insert-delay,0ms)*1.7)]',
    muted
      ? `
        bg-quanta-silver
        group-hover/insert-block:bg-quanta-sapphire
      `
      : 'bg-quanta-sapphire',
  );
  const button = (
    <button
      type="button"
      tabIndex={buttonTabIndex}
      className={cn(
        'group/insert-button mx-2 h-7 min-w-7 shrink-0 cursor-pointer outline-none',
        buttonClassName,
      )}
      aria-label={label}
      onMouseDown={keepSelection}
      onClick={onClick}
    >
      {/* The circle grows, not the button, which keeps its size. */}
      <span
        className={cn(
          `
            flex size-full scale-(--insert-shown) items-center justify-center rounded-full border-2
            delay-(--insert-delay,0ms)
            group-focus-visible/insert-button:ring-2 group-focus-visible/insert-button:ring-ring
            group-focus-visible/insert-button:ring-offset-2
          `,
          text && 'gap-1 px-2.5 text-xs font-medium',
          GROW,
          open
            ? 'border-quanta-sapphire bg-quanta-sapphire text-white'
            : muted
              ? `
                border-quanta-pigeon bg-background text-quanta-pigeon
                group-hover/insert-block:border-quanta-sapphire
                group-hover/insert-block:text-quanta-sapphire
              `
              : 'border-quanta-sapphire bg-background text-quanta-sapphire',
        )}
      >
        {/* Turned, the + is a cross: it closes the chooser. */}
        <PlusIcon
          aria-hidden="true"
          className={cn(
            `
              size-3.5 transition-transform duration-200
              motion-reduce:transition-none
            `,
            open && 'rotate-45',
          )}
          strokeWidth={3}
        />
        {text}
      </span>
    </button>
  );

  return (
    <div
      contentEditable={false}
      data-shown={open ? 'always' : shown}
      {...props}
      className={cn(
        'group/insert-block flex items-center select-none',
        // It stays while the chooser is open, to show where the block goes.
        open || shown === 'always' ? SHOWN : SHOWN_ON_HOVER,
        shown === 'touch' && 'pointer-coarse:[--insert-shown:1]',
        className,
      )}
    >
      <span aria-hidden="true" className={cn(line, 'origin-right')} />
      {wrapButton ? wrapButton(button) : button}
      <span aria-hidden="true" className={cn(line, 'origin-left')} />
    </div>
  );
}

// The chooser is a React child of the editor, which would handle its keys,
// clicks and pastes as its own.
const stopPropagation = (event: React.SyntheticEvent) =>
  event.stopPropagation();

const KEEP_FROM_EDITOR = {
  onBeforeInput: stopPropagation,
  onClick: stopPropagation,
  onCopy: stopPropagation,
  onCut: stopPropagation,
  onKeyDown: stopPropagation,
  onMouseDown: stopPropagation,
  onPaste: stopPropagation,
};

/**
 * Runs `callback` as soon as the block with the selection is rendered, before
 * it's painted. Slate can't take the focus earlier, and later, what's typed
 * right after a choice would be lost.
 */
const onceRendered = (editor: PlateEditor, callback: () => void) => {
  const root = editor.api.toDOMNode(editor);
  if (!root) return;
  const run = () => {
    if (
      editor.operations.length > 0 ||
      !editor.selection ||
      !editor.api.toDOMRange(editor.selection)
    ) {
      return;
    }
    observer.disconnect();
    clearTimeout(timer);
    callback();
  };
  const observer = new MutationObserver(run);
  observer.observe(root, { childList: true, subtree: true });
  // Text chosen for an empty line changes nothing in the page.
  const timer = setTimeout(() => {
    run();
    observer.disconnect();
  }, 100);
};

export function InsertPoint({ label, getTarget, ...props }: InsertPointProps) {
  const editor = useEditorRef();
  const [target, setTarget] = React.useState<InsertTarget>();
  // Whether a block was chosen: the focus then goes to it, not to the +.
  const chosen = React.useRef(false);

  return (
    <Popover
      open={!!target}
      onOpenChange={(nextOpen) => {
        if (nextOpen) chosen.current = false;
        setTarget(nextOpen ? getTarget() : undefined);
      }}
    >
      <InsertLine
        {...props}
        label={label}
        open={!!target}
        wrapButton={(button) => (
          <PopoverTrigger asChild>{button}</PopoverTrigger>
        )}
      />
      {target && (
        <PopoverContent
          className="w-90 max-w-[calc(100vw-1rem)] rounded-lg border-quanta-smoke p-3 shadow-xl"
          aria-label={label}
          collisionPadding={8}
          onCloseAutoFocus={(event) => {
            if (chosen.current) event.preventDefault();
          }}
          {...KEEP_FROM_EDITOR}
        >
          <BlockChooser
            editor={editor}
            // A block that's there already: the container is the same.
            path={
              target.replace || !PathApi.hasPrevious(target.at)
                ? target.at
                : PathApi.previous(target.at)!
            }
            onClose={() => setTarget(undefined)}
            onChoose={(item) => {
              chosen.current = true;
              setTarget(undefined);
              // The page can change meanwhile, as when an upload ends.
              const current = getTarget() ?? target;
              const animate = prepareInsertAnimation(editor, current.at);
              insertChosenBlock(editor, current, () =>
                item.onSelect(editor, item.value),
              );
              onceRendered(editor, () => {
                if (item.focusEditor !== false) editor.tf.focus();
                animate();
              });
            }}
          />
        </PopoverContent>
      )}
    </Popover>
  );
}
