import {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useRevalidator } from 'react-router';
import type { LockHolder } from '@plone/layout/helpers';
import config from '@plone/registry';
import type { LockResult } from '../../routes/api/lock';
import { useFormatDate } from '../History/useFormatDate';
import { requestLock, startContentLock } from './lockKeeper';
import LockedNotice, { type LockedNoticeProps } from './LockedNotice';

const ContentLockContext = createContext<() => void>(() => undefined);

/**
 * A function that says who is editing the item now, for a form whose save was
 * refused because of a lock.
 */
export const useReportLock = () => useContext(ContentLockContext);

const toast = (name: 'show' | 'close') =>
  config.getUtility({ name, type: 'toast' }).method;

export interface ContentLockProps {
  /** The path of the item. */
  path: string;
  title: string;
  /** Whether the item can be locked. */
  lockable: boolean;
  /** Who else is editing the item. */
  holder: LockHolder | null;
  /** The editor. */
  children: ReactNode;
}

/**
 * Locks the item while its editor is open. If someone else is editing it, it
 * says so instead of opening the editor. An editor that is open stays open,
 * with what it holds, when someone else takes the lock.
 */
export default function ContentLock({
  path,
  title,
  lockable,
  holder,
  children,
}: ContentLockProps) {
  // Once open, the editor doesn't close when the page's data changes.
  const [isOpen, setIsOpen] = useState(!holder);
  if (!isOpen && !holder) setIsOpen(true);

  if (isOpen) {
    return lockable ? (
      <LockWhileOpen path={path}>{children}</LockWhileOpen>
    ) : (
      children
    );
  }

  return <Locked title={title} path={path} holder={holder!} />;
}

function Locked(props: Pick<LockedNoticeProps, 'title' | 'path' | 'holder'>) {
  const { revalidate } = useRevalidator();
  return (
    <LockedNotice
      {...props}
      onUnlock={async () => {
        const { held } = await requestLock(props.path, { force: true });
        // The editor opens with what the other user has saved.
        await revalidate();
        return held;
      }}
    />
  );
}

function LockWhileOpen({
  path,
  children,
}: {
  path: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const formatDate = useFormatDate();
  const lock = useRef<ReturnType<typeof startContentLock>>(undefined);
  const holder = useRef<LockHolder>(undefined);
  const notice = useRef<string | undefined>(undefined);

  const closeNotice = () => {
    if (notice.current) toast('close')?.(notice.current);
    notice.current = undefined;
  };

  const showLocked = useEffectEvent((by: LockHolder) => {
    closeNotice();
    notice.current = toast('show')?.(
      {
        title: t('cmsui.lock.lostTitle', { name: by.name }),
        description: [
          t('cmsui.lock.lostDescription'),
          by.date &&
            t('cmsui.lock.lastActivity', { date: formatDate(by.date) }),
        ]
          .filter(Boolean)
          .join(' '),
        className: 'error',
        ...(by.stealable && {
          action: {
            label: t('cmsui.lock.unlock'),
            onAction: () => void lock.current?.takeOver(),
          },
        }),
      },
      // Until it's closed.
      { timeout: 0 },
    );
  });

  const showRegained = useEffectEvent((from: LockHolder) => {
    closeNotice();
    notice.current = toast('show')?.(
      {
        title: t('cmsui.lock.regainedTitle'),
        description: t('cmsui.lock.regainedDescription', { name: from.name }),
        className: 'warning',
      },
      { timeout: 0 },
    );
  });

  const update = useEffectEvent((result: LockResult) => {
    const previous = holder.current;
    holder.current = result.holder ?? undefined;
    if (result.holder) {
      if (result.holder.name !== previous?.name) showLocked(result.holder);
    } else if (previous) {
      showRegained(previous);
    }
  });

  useEffect(() => {
    lock.current = startContentLock(path, (result) => update(result));
    return () => {
      lock.current?.stop();
      lock.current = undefined;
      holder.current = undefined;
      closeNotice();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `update` is an effect event
  }, [path]);

  const report = useMemo(
    () => () => {
      // Shows the notice again, if it was closed.
      holder.current = undefined;
      void lock.current?.check();
    },
    [],
  );

  return (
    <ContentLockContext.Provider value={report}>
      {children}
    </ContentLockContext.Provider>
  );
}
