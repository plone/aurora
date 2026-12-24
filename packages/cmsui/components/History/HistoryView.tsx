import { useMemo, useState } from 'react';
import { VisuallyHidden } from 'react-aria';
import { useTranslation } from 'react-i18next';
import { useMediaQuery } from 'usehooks-ts';
import type { GetHistoryResponse } from '@plone/types';
import {
  Badge,
  Button,
  Cell,
  Column,
  Heading,
  Menu,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  ModalSheet,
  Row,
  Table,
  TableBody,
  TableHeader,
} from '@plone/quanta';
import {
  EyeIcon,
  HistoryIcon,
  MoreoptionsIcon,
  ReviewIcon,
} from '@plone/icons';
import type { EditorBreadcrumb } from '../ContentForm/EditorBreadcrumbs';
import { reviewStateColor } from '../../helpers/reviewState';
import {
  actorName,
  isVersionEntry,
  previousStates,
  previousVersion,
  relativeTime,
  reviewChangesPath,
  stateChange,
  versionEntries,
  type HistoryEntry,
  type VersionEntry,
} from './history';
import { HistoryHeader } from './HistoryHeader';
import { useFormatDate } from './useFormatDate';

export interface HistoryViewProps {
  /** The path of the content. */
  path: string;
  title: string;
  history: GetHistoryResponse;
  /** The time that the relative times are seen from. */
  now: string;
  breadcrumbs?: EditorBreadcrumb[];
  onRevert: (version: number) => void;
  isReverting?: boolean;
}

/** Edits are green, workflow changes have the color of their state. */
const dotColor = (entry: HistoryEntry) =>
  isVersionEntry(entry)
    ? 'bg-quanta-neon'
    : reviewStateColor(entry.review_state);

const itemClassName = 'gap-4 py-1.5 text-quanta-space';
const iconClassName = 'shrink-0 text-quanta-pigeon';

function VersionMenu({
  path,
  entry,
  label,
  base,
  isCurrent,
  isDisabled,
  onRevert,
}: {
  path: string;
  entry: VersionEntry;
  label: string;
  base?: VersionEntry;
  isCurrent: boolean;
  isDisabled: boolean;
  onRevert: () => void;
}) {
  const { t } = useTranslation();
  return (
    <MenuTrigger placement="bottom end">
      <Button
        variant="icon"
        aria-label={label}
        className="ms-auto"
        isDisabled={isDisabled}
      >
        <MoreoptionsIcon size="sm" />
      </Button>
      <Menu aria-label={label} className="min-w-48 px-1.5">
        {base && (
          <MenuItem
            id="review"
            href={reviewChangesPath(path, base.version, entry.version)}
            className={itemClassName}
          >
            <ReviewIcon size="sm" className={iconClassName} />
            {t('cmsui.history.reviewChanges')}
          </MenuItem>
        )}
        <MenuItem
          id="view"
          href={isCurrent ? path : `${path}?version=${entry.version}`}
          className={itemClassName}
        >
          <EyeIcon size="sm" className={iconClassName} />
          {t('cmsui.history.viewRevision')}
        </MenuItem>
        {entry.may_revert && !isCurrent && (
          <>
            <MenuSeparator />
            <MenuItem
              id="revert"
              onAction={onRevert}
              className={`
                ${itemClassName}
                text-quanta-candy
              `}
            >
              <HistoryIcon size="sm" className="shrink-0" />
              {t('cmsui.history.revert')}
            </MenuItem>
          </>
        )}
      </Menu>
    </MenuTrigger>
  );
}

/** Asks before the content goes back to a version. */
function RevertDialog({
  title,
  entry,
  onCancel,
  onConfirm,
}: {
  title: string;
  entry: VersionEntry | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  const formatDate = useFormatDate();
  // The dialog keeps its text while it closes.
  const [shown, setShown] = useState(entry);
  if (entry && entry !== shown) setShown(entry);

  return (
    <ModalSheet
      isOpen={entry !== null}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
      className="[--modal-max-width:480px]"
    >
      <Heading slot="title" className="mb-2 text-xl font-bold">
        {t('cmsui.history.revertDialog.title')}
      </Heading>
      <p className="text-sm wrap-break-word text-quanta-iron">
        {t('cmsui.history.revertDialog.description', {
          title,
          time: shown ? formatDate(shown.time) : '',
          interpolation: { escapeValue: false },
        })}
      </p>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="neutral" onPress={onCancel}>
          {t('cmsui.cancel')}
        </Button>
        <Button variant="destructive" accent onPress={onConfirm}>
          {t('cmsui.history.revertDialog.confirm')}
        </Button>
      </div>
    </ModalSheet>
  );
}

/**
 * The history of a content: its edits and its workflow changes, the newest
 * first. The versions of the edits can be reviewed, viewed and reverted to.
 */
export function HistoryView({
  path,
  title,
  history,
  now,
  breadcrumbs,
  onRevert,
  isReverting = false,
}: HistoryViewProps) {
  const { t, i18n } = useTranslation();
  const formatDate = useFormatDate();
  const [reverting, setReverting] = useState<VersionEntry | null>(null);
  // On a phone, who, when and the change note go below what was done.
  const isNarrow = useMediaQuery('(width < 48rem)', {
    initializeWithValue: false,
  });

  const versions = useMemo(() => versionEntries(history), [history]);
  const states = useMemo(() => previousStates(history), [history]);

  const time = (entry: HistoryEntry) => (
    <time dateTime={entry.time}>
      {relativeTime(entry.time, now, i18n.language)}
    </time>
  );

  return (
    <div className="history flex flex-col gap-8">
      <HistoryHeader
        title={t('cmsui.history.changesTo', {
          title,
          interpolation: { escapeValue: false },
        })}
        description={t('cmsui.history.description')}
        breadcrumbs={breadcrumbs}
      />
      <Table
        // The columns are laid out once: another set needs another table.
        key={isNarrow ? 'narrow' : 'wide'}
        aria-label={t('cmsui.history.title')}
        className="max-h-none"
      >
        <TableHeader>
          <Column isRowHeader width="2fr" minWidth={isNarrow ? 180 : 220}>
            {t('cmsui.history.columns.action')}
          </Column>
          {!isNarrow && (
            <>
              <Column width="1fr" minWidth={120}>
                {t('cmsui.history.columns.by')}
              </Column>
              <Column width="1fr" minWidth={180}>
                {t('cmsui.history.columns.time')}
              </Column>
              <Column width="2fr" minWidth={140}>
                {t('cmsui.history.columns.note')}
              </Column>
            </>
          )}
          <Column width={64} minWidth={64}>
            <VisuallyHidden>{t('cmsui.history.columns.tools')}</VisuallyHidden>
          </Column>
        </TableHeader>
        <TableBody
          renderEmptyState={() => (
            <p className="px-4 py-10 text-quanta-iron not-italic">
              {t('cmsui.history.empty')}
            </p>
          )}
        >
          {history.map((entry, index) => {
            const version = isVersionEntry(entry) ? entry : undefined;
            const isCurrent = version !== undefined && version === versions[0];
            const action = entry.transition_title || entry.action;
            const state = stateChange(entry, states[index]);
            // Not the index: a revert adds an entry before the others.
            const key = version
              ? `version-${version.version}`
              : `${entry.time}-${history.length - index}`;
            return (
              <Row key={key} id={key} textValue={action}>
                <Cell>
                  <div className="flex items-baseline gap-3 py-2.5 whitespace-normal">
                    <span
                      aria-hidden
                      className={`
                        size-2 shrink-0 rounded-full
                        ${dotColor(entry)}
                      `}
                    />
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span
                        className={`
                          flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold
                          text-quanta-denim
                        `}
                      >
                        <span>
                          {action}
                          {state && (
                            <span className="font-normal text-quanta-iron">
                              {' '}
                              ({state})
                            </span>
                          )}
                        </span>
                        {isCurrent && (
                          <Badge>{t('cmsui.history.current')}</Badge>
                        )}
                      </span>
                      {isNarrow && (
                        <>
                          <span className="text-[13px] leading-5 text-quanta-iron">
                            {actorName(entry)} · {time(entry)}
                          </span>
                          {entry.comments && (
                            <span className="text-[13px] leading-5 wrap-anywhere">
                              {entry.comments}
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </Cell>
                {!isNarrow && (
                  <>
                    <Cell>{actorName(entry)}</Cell>
                    <Cell>
                      <div className="flex flex-col">
                        <span className="leading-5">{time(entry)}</span>
                        <span className="text-[13px] leading-5 text-quanta-iron">
                          {formatDate(entry.time)}
                        </span>
                      </div>
                    </Cell>
                    <Cell>
                      <div className="py-2.5 wrap-anywhere whitespace-normal">
                        {entry.comments}
                      </div>
                    </Cell>
                  </>
                )}
                <Cell>
                  {version && (
                    <VersionMenu
                      path={path}
                      entry={version}
                      label={t('cmsui.history.versionActions', {
                        version: version.version,
                      })}
                      base={previousVersion(versions, version.version)}
                      isCurrent={isCurrent}
                      isDisabled={isReverting}
                      onRevert={() => setReverting(version)}
                    />
                  )}
                </Cell>
              </Row>
            );
          })}
        </TableBody>
      </Table>
      <RevertDialog
        title={title}
        entry={reverting}
        onCancel={() => setReverting(null)}
        onConfirm={() => {
          if (reverting) onRevert(reverting.version);
          setReverting(null);
        }}
      />
    </div>
  );
}

export default HistoryView;
