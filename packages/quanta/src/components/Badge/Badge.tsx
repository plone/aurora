import React from 'react';
import { tv, type VariantProps } from 'tailwind-variants';

export const badgeStyles = tv({
  base: 'shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold',
  variants: {
    color: {
      primary: 'bg-quanta-arctic text-quanta-royal',
      warning: 'bg-quanta-cream text-quanta-bronze',
      success: 'bg-quanta-daiquiri text-quanta-turtle',
      danger: 'bg-quanta-ballet text-quanta-wine',
    },
  },
  defaultVariants: {
    color: 'primary',
  },
});

export interface BadgeProps
  extends
    Omit<React.HTMLAttributes<HTMLSpanElement>, 'color'>,
    VariantProps<typeof badgeStyles> {}

export function Badge({ color, className, ...props }: BadgeProps) {
  return <span {...props} className={badgeStyles({ color, className })} />;
}
