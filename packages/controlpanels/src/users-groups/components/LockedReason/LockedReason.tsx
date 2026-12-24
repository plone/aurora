import type { ReactNode } from 'react';
import { LockIcon } from '@plone/icons';

/**
 * Why something can't be changed, next to it and always visible: a tooltip
 * doesn't reach touch screens, nor a disabled control the keyboard. Give the
 * control `aria-describedby` with its `id`.
 */
export function LockedReason({
  id,
  children,
}: {
  id?: string;
  children: ReactNode;
}) {
  return (
    <p
      id={id}
      className="m-0 flex items-start gap-1.5 text-xs text-quanta-iron"
    >
      <LockIcon aria-hidden className="size-3.5 shrink-0" />
      <span className="min-w-0 wrap-anywhere">{children}</span>
    </p>
  );
}
