import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LockIcon } from '@plone/icons';
import type { LockHolder } from '@plone/layout/helpers';
import { Button, Container, Link } from '@plone/quanta';
import { useFormatDate } from '../History/useFormatDate';

export interface LockedNoticeProps {
  title: string;
  path: string;
  holder: LockHolder;
  /** Takes the lock from its holder. Returns whether it did. */
  onUnlock: () => Promise<boolean>;
}

/** Shown in place of the editor while someone else is editing the item. */
export default function LockedNotice({
  title,
  path,
  holder,
  onUnlock,
}: LockedNoticeProps) {
  const { t } = useTranslation();
  const formatDate = useFormatDate();
  const [state, setState] = useState<'idle' | 'pending' | 'failed'>('idle');

  const unlock = async () => {
    setState('pending');
    setState((await onUnlock().catch(() => false)) ? 'idle' : 'failed');
  };

  return (
    <Container as="main" id="main" width="narrow" className="px-4 py-12">
      <LockIcon aria-hidden className="mb-4 size-10 text-quanta-iron" />
      <h1 className="mb-4 text-3xl font-bold wrap-anywhere">
        {t('cmsui.lock.title', { title })}
      </h1>
      <p>
        {t('cmsui.lock.description', { name: holder.name })}
        {holder.date && (
          <>
            {' '}
            {t('cmsui.lock.lastActivity', { date: formatDate(holder.date) })}
          </>
        )}
      </p>
      {holder.stealable && <p className="mt-2">{t('cmsui.lock.unlockHelp')}</p>}
      <div className="mt-6 flex flex-wrap items-center gap-4">
        {holder.stealable && (
          <Button
            variant="primary"
            accent
            isPending={state === 'pending'}
            onPress={unlock}
          >
            {t('cmsui.lock.unlockAndEdit')}
          </Button>
        )}
        <Link href={path || '/'}>{t('cmsui.lock.back')}</Link>
      </div>
      <p role="alert" className="mt-4 text-quanta-candy">
        {state === 'failed' && t('cmsui.lock.unlockFailed')}
      </p>
    </Container>
  );
}
