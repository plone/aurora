import type { ReactNode } from 'react';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import { messages } from '../../messages';

const VARIANTS = {
  error: 'border-quanta-candy bg-quanta-ballet',
  info: 'border-quanta-sky bg-quanta-arctic',
};

export interface NoticeProps {
  children: ReactNode;
  variant?: keyof typeof VARIANTS;
  /** Plone's own messages, in English: shown on demand. */
  details?: string[];
}

/** A message that stays: why something is unavailable, or what failed. */
export function Notice({ children, variant = 'info', details }: NoticeProps) {
  const t = useTranslate();
  const shown = [...new Set(details?.filter(Boolean))];
  return (
    <div
      role={variant === 'error' ? 'alert' : undefined}
      className={`
        flex flex-col gap-1 rounded-md border border-solid px-4 py-3 text-sm wrap-anywhere
        text-quanta-space
        ${VARIANTS[variant]}
      `}
    >
      <div>{children}</div>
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
    </div>
  );
}
