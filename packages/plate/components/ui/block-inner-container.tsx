import type { CSSProperties, PropsWithChildren } from 'react';

import clsx from 'clsx';

type BlockInnerContainerProps = PropsWithChildren<{
  className?: string;
  style?: CSSProperties;
  /**
   * Marks a surface, a block that sets its own background and text colours
   * (`data-surface`): the theme recomputes its lines, subtle fills and
   * muted text from them.
   */
  surface?: string;
}>;

export function BlockInnerContainer({
  children,
  className,
  style,
  surface,
}: BlockInnerContainerProps) {
  return (
    <div
      className={clsx('block-inner-container', className)}
      style={style}
      data-surface={surface}
    >
      {children}
    </div>
  );
}
