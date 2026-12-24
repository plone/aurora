import { useId, useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import clsx from 'clsx';
import { Button } from '@plone/quanta';

interface AsidePanelProps {
  /** The panel's name, for assistive technology. */
  label?: string;
  header?: ReactNode;
  children?: ReactNode;
}

/**
 * A panel next to the form, to read while editing. It stays in sight while the
 * form scrolls. On narrow screens it sits above the form, closed at first, so
 * the form isn't pushed out of the screen.
 */
export default function AsidePanel({
  label,
  header,
  children,
}: AsidePanelProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const bodyId = useId();

  // A link followed in this tab would leave the form and lose what was typed.
  const openLinksInNewTab = (event: MouseEvent) => {
    const link = (event.target as Element).closest('a');
    const href = link?.getAttribute('href');
    if (!link || !href || href.startsWith('#') || link.target === '_blank') {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    window.open(link.href, '_blank', 'noopener');
  };

  return (
    <aside
      aria-label={label}
      className={`
        min-w-0 self-start rounded-lg border border-quanta-silver bg-quanta-air
        lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto
      `}
    >
      <div
        className={`
          flex items-center justify-between gap-4 rounded-t-lg bg-quanta-snow px-4 py-2.5
          lg:sticky lg:top-0 lg:z-10
        `}
      >
        <div className="min-w-0 flex-1">{header}</div>
        <Button
          variant="neutral"
          size="S"
          className="lg:hidden"
          aria-expanded={open}
          aria-controls={bodyId}
          onPress={() => setOpen((value) => !value)}
        >
          {open ? t('cmsui.editor.hideAside') : t('cmsui.editor.showAside')}
        </Button>
      </div>
      <div
        id={bodyId}
        onClickCapture={openLinksInNewTab}
        className={clsx('p-4', { 'max-lg:hidden': !open })}
      >
        {children}
      </div>
    </aside>
  );
}
