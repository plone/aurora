import * as React from 'react';

import { Button, type ButtonProps } from '@plone/quanta';

import { cn } from '../../lib/utils';

/*
 * Building blocks for the settings of Plate blocks, on top of Quanta, so they
 * look like the rest of the host's settings. They work in any host: Quanta
 * runs in Plone Aurora and in Volto.
 */

/** A titled group of settings, below a rule. */
export function SettingsSection({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  const headingId = React.useId();
  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        'flex flex-col gap-3 border-t border-quanta-silver pt-4',
        className,
      )}
    >
      <h3
        id={headingId}
        className="text-xs font-semibold tracking-wide text-quanta-pigeon uppercase"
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
