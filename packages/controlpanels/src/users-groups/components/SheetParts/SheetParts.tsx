import {
  useEffect,
  useId,
  useRef,
  type ComponentType,
  type ReactNode,
} from 'react';
import { Button, Dialog, Heading, Modal, Spinner } from '@plone/quanta';
import { CloseIcon } from '@plone/icons';
import {
  useNavigationBlocker,
  useTranslate,
} from '../../../provider/ControlPanelsProvider';
import type { Message } from '../../../provider/messages';
import { useToastOffset } from '../../../shared/useToastOffset';
import { toFailure } from '../../failure';
import { messages } from '../../messages';
import { LockedReason } from '../LockedReason/LockedReason';
import { Notice } from '../Notice/Notice';
import { StatusChip } from '../StatusChip/StatusChip';

/** Calls `onClosed` once the sheet's content is gone from the page. */
export function useOnClosed(
  onClosed: ((id: string) => void) | undefined,
  id: string,
) {
  const closed = useRef(onClosed);
  useEffect(() => {
    closed.current = onClosed;
  });
  useEffect(() => () => closed.current?.(id), [id]);
}

/**
 * The content of a user's or group's sheet: its title, and what it shows
 * while loading or when that fails. Nothing here takes the focus: `Sheet`
 * moves it to the dialog, named after the title, once it has slid in.
 * Earlier, it would stop it halfway.
 */
export function SheetFrame({
  title,
  subtitle,
  icon: Icon,
  mark,
  onClose,
  error,
  errorMessage,
  loadingMessage,
  isLoading,
  onRetry,
  children,
}: {
  title: string;
  /** The id, and what else tells them apart. */
  subtitle?: ReactNode;
  icon: ComponentType<{ 'aria-hidden'?: boolean }>;
  /** Next to the title, e.g. "You". */
  mark?: ReactNode;
  onClose: () => void;
  error: unknown;
  errorMessage: Message;
  loadingMessage: Message;
  isLoading: boolean;
  onRetry: () => void;
  /** Left out until it has loaded once. */
  children?: ReactNode;
}) {
  const t = useTranslate();
  const failure = error ? toFailure(error) : undefined;
  return (
    <div className="flex min-h-full flex-col gap-6">
      <header
        className={`
          sticky -top-6 z-10 -mx-6 -mt-6 flex items-start justify-between gap-4 bg-quanta-air px-6
          pt-6 pb-2
        `}
      >
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={`
              flex size-12 shrink-0 items-center justify-center rounded-full bg-quanta-snow
              text-quanta-iron
            `}
          >
            <Icon aria-hidden />
          </span>
          <div className="flex min-w-0 flex-col gap-1 wrap-anywhere">
            <div className="flex flex-wrap items-center gap-2">
              <Heading slot="title" className="m-0 text-lg font-semibold">
                {title}
              </Heading>
              {mark}
            </div>
            {subtitle && (
              <span className="font-mono text-xs opacity-70">{subtitle}</span>
            )}
          </div>
        </div>
        <Button
          variant="icon"
          aria-label={t(messages.userClose)}
          onPress={onClose}
        >
          <CloseIcon size="sm" aria-hidden />
        </Button>
      </header>
      {failure && (
        <div className="flex flex-col items-start gap-3">
          <Notice
            variant="error"
            title={t(errorMessage)}
            details={[failure.details]}
            actions={
              <Button size="S" isPending={isLoading} onPress={onRetry}>
                {t(messages.usersRetry)}
              </Button>
            }
          >
            {t(failure.message)}
          </Notice>
        </div>
      )}
      {/* Also when loading it again failed: the form may have changes. */}
      {children ??
        (!failure && (
          <div role="status" className="py-4">
            <Spinner label={t(loadingMessage)} />
          </div>
        ))}
    </div>
  );
}

export function SheetSection({
  title,
  isDirty,
  count,
  children,
}: {
  title: string;
  /** How many are in it, next to the title. */
  count?: number;
  /** Marks a section with changes that aren't saved. */
  isDirty?: boolean;
  children: ReactNode;
}) {
  const t = useTranslate();
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={`
        flex flex-col gap-4 border-0 border-b border-solid border-quanta-smoke pb-6
        last-of-type:border-b-0
      `}
    >
      <div className="flex items-center gap-2">
        <h3 id={id} className="m-0 text-base font-semibold">
          {title}
        </h3>
        {count !== undefined && <StatusChip>{count}</StatusChip>}
        {isDirty && (
          <span
            role="img"
            aria-label={t(messages.userUnsavedMark)}
            className="size-1.5 shrink-0 rounded-full bg-quanta-gold"
          />
        )}
      </div>
      {children}
    </section>
  );
}

/** What failed, in words, and what Plone said. */
export interface Problems {
  texts: string[];
  details: string[];
}

/** Stays at the bottom of the sheet while there are changes, or problems. */
export function SaveBar({
  sections,
  problems,
  isSaving,
  isInvalid,
  invalidReason,
  onDiscard,
  onSave,
}: {
  /** The sections with changes. Empty without any. */
  sections: string;
  problems?: Problems;
  isSaving: boolean;
  isInvalid: boolean;
  /** What to put right before saving. */
  invalidReason?: string;
  onDiscard: () => void;
  onSave: () => void;
}) {
  const t = useTranslate();
  const ref = useToastOffset();
  if (!sections && !problems) return null;
  return (
    <div
      ref={ref}
      className={`
        sticky -bottom-6 z-10 -mx-6 mt-auto -mb-6 flex flex-col gap-3 border-0 border-t border-solid
        border-quanta-smoke bg-quanta-cream px-6 py-3 text-sm
      `}
    >
      {problems && (
        <Notice variant="error" details={problems.details}>
          {problems.texts.map((text) => (
            <p key={text} className="m-0">
              {text}
            </p>
          ))}
        </Notice>
      )}
      {sections && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="status" className="flex flex-col gap-1">
            <span>{t(messages.userUnsaved, { sections })}</span>
            {isInvalid && invalidReason && (
              <LockedReason>{invalidReason}</LockedReason>
            )}
          </div>
          <div className="flex gap-2">
            <Button accent onPress={onDiscard} isDisabled={isSaving}>
              {t(messages.userDiscard)}
            </Button>
            <Button
              variant="primary"
              accent
              isDisabled={isInvalid}
              isPending={isSaving}
              onPress={onSave}
            >
              {t(messages.userSave)}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Asks before a navigation that would lose the changes: Escape, a click outside and the back button are navigations too. */
export function LeaveDialog({
  isDirty,
  name,
  changes,
  onDiscard,
}: {
  isDirty: boolean;
  name: string;
  /** What would be lost, one line each. */
  changes: string[];
  onDiscard: () => void;
}) {
  const t = useTranslate();
  const blocker = useNavigationBlocker(isDirty);
  return (
    <Modal
      isOpen={blocker.isBlocked}
      onOpenChange={(isOpen) => !isOpen && blocker.cancel()}
      isDismissable
    >
      <Dialog role="alertdialog" className="flex w-full flex-col gap-4 p-8">
        <Heading slot="title" className="m-0 text-xl font-semibold">
          {t(messages.userLeaveTitle)}
        </Heading>
        <p className="m-0 text-sm">
          {t(messages.userLeaveDescription, { name })}
        </p>
        <ul className="m-0 list-disc ps-5 text-sm wrap-anywhere">
          {changes.map((change) => (
            <li key={change}>{change}</li>
          ))}
        </ul>
        <div className="flex justify-end gap-2">
          <Button autoFocus onPress={blocker.cancel}>
            {t(messages.userKeepEditing)}
          </Button>
          <Button
            variant="destructive"
            accent
            onPress={() => {
              onDiscard();
              blocker.proceed();
            }}
          >
            {t(messages.userDiscardChanges)}
          </Button>
        </div>
      </Dialog>
    </Modal>
  );
}
