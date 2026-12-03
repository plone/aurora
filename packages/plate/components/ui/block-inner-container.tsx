import type { ComponentProps } from 'react';

import clsx from 'clsx';

type BlockInnerContainerProps = ComponentProps<'div'>;

export function BlockInnerContainer({
  children,
  className,
  ...props
}: BlockInnerContainerProps) {
  return (
    <div className={clsx('block-inner-container', className)} {...props}>
      {children}
    </div>
  );
}
