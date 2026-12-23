import * as React from 'react';

import { Button, type ButtonProps } from '@plone/quanta';

import { cn } from '../../lib/utils';

/*
 * Building blocks for the settings of Plate blocks, on top of Quanta, so they
 * look like the rest of the host's settings. They work in any host: Quanta
 * runs in Plone Aurora and in Volto.
 */

/**
 * The top of a settings view: its title, then where it is (a breadcrumb), a
 * hint and a note. Every settings view starts with it, so they look alike.
 */
export function SettingsHeader({
  title,
  breadcrumb,
  hint,
  note,
  className,
  ...props
}: {
  title: React.ReactNode;
  breadcrumb?: React.ReactNode;
  hint?: React.ReactNode;
  note?: React.ReactNode;
  className?: string;
} & Omit<React.HTMLAttributes<HTMLElement>, 'title'>) {
  return (
    <header {...props} className={cn('flex flex-col gap-1', className)}>
      <h2 className="text-xl leading-9 font-bold text-quanta-denim">{title}</h2>
      {breadcrumb}
      {hint && <p className="text-xs text-quanta-pigeon">{hint}</p>}
      {note && <p className="mt-1 text-sm text-quanta-iron">{note}</p>}
    </header>
  );
}

/** A titled group of settings, below a rule. */
export function SettingsSection({
  title,
  children,
  className,
  ...props
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
} & Omit<React.HTMLAttributes<HTMLElement>, 'title' | 'children'>) {
  const headingId = React.useId();
  return (
    <section
      {...props}
      aria-labelledby={headingId}
      className={cn(
        'flex flex-col gap-4 border-t border-quanta-silver pt-3.5',
        className,
      )}
    >
      {/* Like the title of a folding fieldset of a block's settings. */}
      <h3
        id={headingId}
        className="text-base leading-6 font-medium text-quanta-denim"
      >
        {title}
      </h3>
      {children}
    </section>
  );
}

/** A labelled row of actions, which wraps in a narrow sidebar. */
export function SettingsActions({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('flex flex-wrap gap-1.5', className)}
    >
      {children}
    </div>
  );
}

/**
 * An action with an icon and a visible label. Destructive actions, such as
 * Delete, are red.
 */
export function SettingsAction({
  icon,
  children,
  destructive,
  className,
  ...props
}: Omit<ButtonProps, 'children' | 'variant' | 'className' | 'class'> & {
  icon: React.ReactNode;
  children: React.ReactNode;
  destructive?: boolean;
  className?: string;
}) {
  return (
    <Button
      {...props}
      variant={destructive ? 'destructive' : 'neutral'}
      className={cn(
        // Quanta draws a button with an icon as a round icon button: this one
        // also has a label.
        `
          inline-flex items-center gap-1.5 border border-quanta-silver
          has-[svg]:rounded-md has-[svg]:px-2.5 has-[svg]:py-1.5 has-[svg]:text-sm
          [&_svg]:size-4 [&_svg]:shrink-0
        `,
        destructive && 'border-quanta-flamingo',
        className,
      )}
    >
      {icon}
      <span>{children}</span>
    </Button>
  );
}
