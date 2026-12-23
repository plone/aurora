import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Button, Dialog, Heading, Modal } from '@plone/quanta';
import { CloseIcon } from '@plone/icons';
import {
  useNavigationBlocker,
  useTranslate,
} from '../../../provider/ControlPanelsProvider';
import type { Message } from '../../../provider/messages';
import { toFailure } from '../../failure';
import { messages } from '../../messages';
import { Notice } from '../Notice/Notice';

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
  onClose,
  error,
  errorMessage,
  loadingMessage,
  isLoading,
  onRetry,
  children,
}: {
  title: string;
  /** The id, when it's not the title. */
  subtitle?: string;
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
      <header className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1 wrap-anywhere">
          <Heading slot="title" className="m-0 text-xl font-semibold">
            {title}
          </Heading>
          {subtitle && subtitle !== title && (
            <span className="text-sm text-quanta-pigeon">{subtitle}</span>
          )}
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
          <Notice variant="error" details={[failure.details]}>
            {t(errorMessage)} {t(failure.message)}
          </Notice>
          <Button isPending={isLoading} onPress={onRetry}>
            {t(messages.usersRetry)}
          </Button>
        </div>
      )}
      {/* Also when loading it again failed: the form may have changes. */}
      {children ??
        (!failure && (
          <p role="status" className="m-0 text-sm">
            {t(loadingMessage)}
          </p>
        ))}
    </div>
  );
}

export function SheetSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h3 id={id} className="m-0 text-base font-semibold">
        {title}
      </h3>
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
  onDiscard,
  onSave,
}: {
  /** The sections with changes. Empty without any. */
  sections: string;
  problems?: Problems;
  isSaving: boolean;
  isInvalid: boolean;
  onDiscard: () => void;
  onSave: () => void;
}) {
  const t = useTranslate();
  if (!sections && !problems) return null;
  return (
    <div
      className={`
        sticky -bottom-6 z-10 -mx-6 mt-auto -mb-6 flex flex-col gap-3 border-0 border-t border-solid
        border-quanta-smoke bg-quanta-air px-6 py-4 text-sm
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
          <span role="status">{t(messages.userUnsaved, { sections })}</span>
          <div className="flex gap-2">
            <Button onPress={onDiscard} isDisabled={isSaving}>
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
  sections,
  onDiscard,
}: {
  isDirty: boolean;
  name: string;
  sections: string;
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
          {t(messages.userLeaveDescription, { name, sections })}
        </p>
        <div className="flex justify-end gap-2">
          <Button onPress={blocker.cancel}>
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
