import type { ReactNode } from 'react';
import { DialogTrigger, Heading, Text } from 'react-aria-components';
import { Button, Link, MenuItem, ModalSheet, Spinner } from '@plone/quanta';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import type { Message } from '../../../provider/messages';
import { toFailure } from '../../failure';
import { messages } from '../../messages';

/** Below it, tables become cards, and filters go in a sheet. */
export const NARROW = '(max-width: 640px)';

/** While there's nothing to show yet. */
export function Loading({ label }: { label: Message }) {
  const t = useTranslate();
  return (
    <div role="status" className="flex justify-center p-4 text-sm">
      <Spinner label={t(label)} />
    </div>
  );
}

/** The list couldn't be loaded. What's around it stays usable. */
export function LoadError({
  message,
  error,
  onRetry,
}: {
  message: Message;
  error: Error;
  onRetry: () => void;
}) {
  const t = useTranslate();
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 text-sm">
      <span>
        {t(message)} {t(toFailure(error).message)}
      </span>
      <Button accent onPress={onRetry}>
        {t(messages.usersRetry)}
      </Button>
    </div>
  );
}

/** Says what to do first on a site with too many users or groups to list. */
export function SearchFirst({
  title,
  children,
  settingsHref,
}: {
  title: string;
  children: ReactNode;
  /** Where to change it. */
  settingsHref: string;
}) {
  const t = useTranslate();
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-sm">
      <p className="m-0 text-base font-semibold">{title}</p>
      <div className="m-0 max-w-prose text-quanta-pigeon">{children}</div>
      <Link href={settingsHref}>{t(messages.usersChangeInSettings)}</Link>
    </div>
  );
}

/** The filters of a list: in a row, or behind a button on a small screen. */
export function Filters({
  isNarrow,
  count,
  children,
}: {
  isNarrow: boolean;
  /** How many are on. */
  count: number;
  children: ReactNode;
}) {
  const t = useTranslate();
  if (!isNarrow) return <>{children}</>;
  return (
    <DialogTrigger>
      <Button accent className="min-h-11">
        {count
          ? t(messages.usersFiltersCount, { number: count })
          : t(messages.usersFilters)}
      </Button>
      <ModalSheet>
        <div className="flex flex-col gap-4">
          <Heading slot="title" className="m-0 text-lg font-semibold">
            {t(messages.usersFilters)}
          </Heading>
          {children}
          <Button slot="close" variant="primary" accent className="min-h-11">
            {t(messages.usersFiltersShow)}
          </Button>
        </div>
      </ModalSheet>
    </DialogTrigger>
  );
}

/** A menu item that says why it's disabled, below its label. */
export function ReasonedMenuItem({
  id,
  label,
  href,
  reason,
}: {
  id: string;
  label: string;
  href?: string;
  /** Left out when it isn't disabled. */
  reason?: string;
}) {
  return (
    <MenuItem
      id={id}
      href={href}
      textValue={label}
      isDisabled={reason !== undefined}
    >
      <span className="flex max-w-64 flex-col whitespace-normal">
        <Text slot="label">{label}</Text>
        {reason && (
          // Quanta's text of a disabled item is too light to read.
          <Text slot="description" className="text-xs text-quanta-iron">
            {reason}
          </Text>
        )}
      </span>
    </MenuItem>
  );
}
