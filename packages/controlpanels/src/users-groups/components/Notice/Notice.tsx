import type { ReactNode } from 'react';
import { Button } from '@plone/quanta';
import { CloseIcon, InfoIcon, LockIcon, WarningIcon } from '@plone/icons';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import { messages } from '../../messages';

const VARIANTS = {
  neutral: {
    box: 'border-quanta-smoke bg-quanta-snow',
    icon: 'text-quanta-iron',
    Icon: LockIcon,
  },
  info: {
    box: 'border-quanta-sky bg-quanta-arctic',
    icon: 'text-quanta-royal',
    Icon: InfoIcon,
  },
  warning: {
    box: 'border-quanta-banana bg-quanta-cream',
    icon: 'text-quanta-bronze',
    Icon: WarningIcon,
  },
  error: {
    box: 'border-quanta-flamingo bg-quanta-ballet',
    icon: 'text-quanta-wine',
    Icon: WarningIcon,
  },
};

export interface NoticeProps {
  /** What it's about, in a few words. */
  title?: ReactNode;
  children?: ReactNode;
  variant?: keyof typeof VARIANTS;
  /** Plone's own messages, in English: shown on demand. */
  details?: string[];
  /** Buttons and links, below the text. */
  actions?: ReactNode;
  /** Shows a button that closes it. */
  onDismiss?: () => void;
}

/** A message that stays: why something is unavailable, or what failed. */
export function Notice({
  title,
  children,
  variant = 'info',
  details,
  actions,
  onDismiss,
}: NoticeProps) {
  const t = useTranslate();
  const { box, icon, Icon } = VARIANTS[variant];
  const shown = [...new Set(details?.filter(Boolean))];
  return (
    <div
      role={variant === 'error' || variant === 'warning' ? 'alert' : undefined}
      className={`
        flex items-start gap-3 rounded-md border border-solid px-4 py-3 text-sm text-quanta-space
        ${box}
      `}
    >
      <Icon
        size="sm"
        aria-hidden
        className={`
          shrink-0
          ${icon}
        `}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1 wrap-anywhere">
        {title && <p className="m-0 font-semibold">{title}</p>}
        {children && <div>{children}</div>}
        {shown.length > 0 && (
          <details>
            <summary className="cursor-pointer">
              {t(messages.noticeDetails)}
            </summary>
            <ul className="m-0 list-none p-0 font-mono text-xs" lang="en">
              {shown.map((detail) => (
                <li key={detail}>{detail}</li>
              ))}
            </ul>
          </details>
        )}
        {actions && <div className="mt-1 flex flex-wrap gap-2">{actions}</div>}
      </div>
      {onDismiss && (
        <Button
          variant="icon"
          aria-label={t(messages.bulkDismiss)}
          onPress={onDismiss}
        >
          <CloseIcon size="sm" aria-hidden />
        </Button>
      )}
    </div>
  );
}
