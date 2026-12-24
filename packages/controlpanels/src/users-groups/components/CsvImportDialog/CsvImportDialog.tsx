import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { FileTrigger } from 'react-aria-components';
import {
  Button,
  Cell,
  Column,
  Dialog,
  DropZone,
  Heading,
  Modal,
  Row,
  Table,
  TableBody,
  TableHeader,
  ToggleButton,
  ToggleButtonGroup,
} from '@plone/quanta';
import {
  useNotify,
  useTranslate,
} from '../../../provider/ControlPanelsProvider';
import { errorMessage, statusOf } from '../../../shared/restapi/request';
import { useDriverData } from '../../../shared/useDriverData';
import { csvBlob, formatCsv, readCsvFile } from '../../csv';
import {
  csvColumns,
  importErrorReport,
  importReport,
  mergeReports,
  planImport,
  toImportFile,
  type ImportNote,
  type ImportPlan,
  type ImportReport,
  type ImportRow,
} from '../../csvImport';
import { download } from '../../download';
import { useUsersGroupsDriver } from '../../driver';
import { toFailure } from '../../failure';
import { buildGroupIndex, type GroupIndex } from '../../groupGraph';
import { counted, messages } from '../../messages';
import type {
  CsvProblem,
  RoleInfo,
  UsersGroupsSettings,
  Viewer,
} from '../../types';
import { useRoleTitle } from '../../useRoleTitle';
import { useCopyDetails } from '../../useCopyDetails';
import { LoadError } from '../ListParts/ListParts';
import { Notice } from '../Notice/Notice';
import { StatusChip } from '../StatusChip/StatusChip';

/** Every user, to tell who the site already has: only without "many users". */
const ALL_USERS = 10_000;
/** More rows would make the dialog slow, and nobody reads them all. */
const ROWS_PAGE = 50;

export interface CsvImportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  viewer: Viewer;
  settings: UsersGroupsSettings;
  roles: RoleInfo[];
  /** Called when users were created, or may have been. The dialog stays open with the result. */
  onImported: () => void;
  /** Closes the dialog to show the new users in the list. */
  onShowUsers: (ids: string[]) => void;
}

/**
 * Creates users from a CSV file: choose the file, check what would be
 * imported, and see what came of each row.
 */
export function CsvImportDialog({
  isOpen,
  onClose,
  ...props
}: CsvImportDialogProps) {
  const [isImporting, setIsImporting] = useState(false);
  return (
    // Not dismissed by a click outside: the result is only shown here.
    <Modal
      isOpen={isOpen}
      onOpenChange={(open) => !open && !isImporting && onClose()}
      isKeyboardDismissDisabled={isImporting}
      className="[--modal-max-width:60rem]"
    >
      <Dialog className="w-full p-8">
        <CsvImport
          onClose={onClose}
          isImporting={isImporting}
          setIsImporting={setIsImporting}
          {...props}
        />
      </Dialog>
    </Modal>
  );
}

type Outcome =
  | { kind: 'done'; report: ImportReport }
  | { kind: 'refused'; problems: CsvProblem[] }
  | { kind: 'error'; error: unknown };

const nameOf = (row: ImportRow) => row.fullname || row.username || row.email;

function CsvImport({
  onClose,
  viewer,
  settings,
  roles,
  onImported,
  onShowUsers,
  isImporting,
  setIsImporting,
}: Omit<CsvImportDialogProps, 'isOpen'> & {
  isImporting: boolean;
  setIsImporting: (isImporting: boolean) => void;
}) {
  const t = useTranslate();
  const notify = useNotify();
  const driver = useUsersGroupsDriver();
  const { manyUsers, useEmailAsLogin } = settings;

  const load = useCallback(async () => {
    const [schema, graph, users] = await Promise.all([
      driver.getUserSchema(),
      driver.listGroupGraph(),
      manyUsers ? undefined : driver.searchUsers({ limit: ALL_USERS }),
    ]);
    return {
      viewer,
      roles,
      schema,
      index: buildGroupIndex(graph),
      useEmailAsLogin,
      canSetPassword: driver.capabilities.setPassword,
      existing:
        users &&
        new Set(users.items.flatMap((user) => [user.id, user.username])),
    };
  }, [driver, viewer, roles, manyUsers, useEmailAsLogin]);
  const { data: context, error, reload } = useDriverData(load);

  const [file, setFile] = useState<{ name: string; text: string }>();
  const [hasReadError, setHasReadError] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>();
  const plan = useMemo(
    () => (file && context ? planImport(file.text, context) : undefined),
    [file, context],
  );
  const ready = plan?.rows.filter((row) => row.problems.length === 0) ?? [];

  const onSelect = async (chosen: File | undefined) => {
    if (!chosen) return;
    setOutcome(undefined);
    try {
      setFile({ name: chosen.name, text: await readCsvFile(chosen) });
      setHasReadError(false);
    } catch {
      setFile(undefined);
      setHasReadError(true);
    }
  };

  const [retryError, setRetryError] = useState<Outcome>();

  /** `before` is the import whose waiting rows are tried again. */
  const onImport = async (rows: ImportRow[], before?: ImportReport) => {
    if (!driver.importUsersCsv || isImporting) return;
    setIsImporting(true);
    // What a retry comes to doesn't replace what is already created.
    const fail = before ? setRetryError : setOutcome;
    if (!before) setOutcome(undefined);
    setRetryError(undefined);
    try {
      const result = await driver.importUsersCsv(toImportFile(rows));
      if (result.validationErrors.length) {
        fail({ kind: 'refused', problems: result.validationErrors });
      } else {
        const report = importReport(rows, result);
        setOutcome({
          kind: 'done',
          report: before ? mergeReports(before, report) : report,
        });
        if (report.created.length) onImported();
        if (report.created.length === rows.length && !report.missingGroups[0]) {
          notify({
            title: t(
              counted(rows.length, {
                one: messages.csvResultAllOne,
                other: messages.csvResultAll,
              }),
              { number: rows.length },
            ),
            variant: 'success',
          });
        }
      }
    } catch (reason) {
      fail({ kind: 'error', error: reason });
      if (statusOf(reason) === undefined) onImported();
    } finally {
      setIsImporting(false);
    }
  };

  // The button that was pressed goes away with its step.
  const step =
    outcome?.kind === 'done' ? 'result' : plan ? 'preview' : 'choose';
  const heading = useRef<HTMLDivElement>(null);
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current !== step) heading.current?.focus();
    shown.current = step;
  }, [step]);

  const picker = (label: string, size?: 'S') => (
    <FileTrigger
      acceptedFileTypes={['.csv', 'text/csv']}
      onSelect={(files) => void onSelect(files?.[0])}
    >
      <Button accent size={size} isDisabled={isImporting}>
        {label}
      </Button>
    </FileTrigger>
  );
  const report = outcome?.kind === 'done' ? outcome.report : undefined;
  const isComplete =
    !!report && report.failed.length + report.waiting.length === 0;
  const createdTitle = t(
    counted(report?.created.length ?? 0, {
      one: messages.csvResultAllOne,
      other: messages.csvResultAll,
    }),
    { number: report?.created.length ?? 0 },
  );

  return (
    <div className="flex flex-col gap-4 text-sm">
      <div ref={heading} tabIndex={-1} className="outline-none">
        <p className="m-0 text-xs font-medium text-quanta-pigeon">
          {t(messages.csvStep, {
            step: step === 'choose' ? 1 : step === 'preview' ? 2 : 3,
          })}
        </p>
        <Heading slot="title" className="m-0 text-xl font-semibold">
          {step === 'choose'
            ? t(messages.csvImportTitle)
            : step === 'preview'
              ? t(messages.csvCheckTitle)
              : isComplete
                ? createdTitle
                : t(messages.csvResultPartial)}
        </Heading>
      </div>

      {error && (
        <LoadError
          message={messages.usersLoadError}
          error={error}
          onRetry={() => void reload()}
        />
      )}
      {hasReadError && (
        <Notice variant="error">{t(messages.csvReadError)}</Notice>
      )}

      {step === 'choose' && (
        <>
          <p className="m-0 text-quanta-iron">{t(messages.csvIntro)}</p>
          <DropZone
            aria-label={t(messages.csvDrop)}
            getDropOperation={() => 'copy'}
            onDrop={async ({ items }) => {
              const item = items.find(({ kind }) => kind === 'file');
              if (item?.kind === 'file') await onSelect(await item.getFile());
            }}
          >
            <div className="flex flex-col items-center gap-2">
              <span>{t(messages.csvDrop)}</span>
              <span className="text-sm text-quanta-iron">
                {t(messages.csvOr)}
              </span>
              {picker(t(messages.csvChoose))}
            </div>
          </DropZone>
          <Instructions context={context} />
          <p role="status" className="m-0">
            {file && !error && t(messages.csvReading)}
          </p>
          <Footer>
            <Button onPress={onClose}>{t(messages.userCancel)}</Button>
          </Footer>
        </>
      )}

      {step === 'preview' && plan && context && file && (
        <>
          <div className="flex flex-wrap items-center gap-2 wrap-anywhere">
            <span>
              <strong className="font-semibold">{file.name}</strong>
              {!plan.error && (
                <span className="text-quanta-iron">
                  {' · '}
                  {t(
                    counted(plan.rows.length, {
                      one: messages.csvRowCountOne,
                      other: messages.csvRowCount,
                    }),
                    { number: plan.rows.length },
                  )}
                </span>
              )}
            </span>
            {picker(t(messages.csvChooseOther), 'S')}
          </div>
          {plan.error ? (
            <Notice variant="error">
              {t(plan.error.message, plan.error.values)}
            </Notice>
          ) : (
            <Preview
              // Another file starts again.
              key={file.text}
              plan={plan}
              ready={ready.length}
              index={context.index}
              roles={roles}
            />
          )}
          {outcome && <Failed outcome={outcome} />}
          <p
            role="status"
            className={`
              m-0
              empty:hidden
            `}
          >
            {isImporting && t(messages.csvImporting)}
          </p>
          <Footer
            note={[
              t(messages.csvChecked),
              ...(manyUsers ? [t(messages.csvCheckedMany)] : []),
            ].join(' ')}
          >
            <Button
              onPress={() => {
                setFile(undefined);
                setOutcome(undefined);
              }}
              isDisabled={isImporting}
            >
              {t(messages.csvBack)}
            </Button>
            <Button
              variant="primary"
              accent
              isDisabled={ready.length === 0}
              isPending={isImporting}
              onPress={() => void onImport(ready)}
            >
              {t(
                counted(ready.length, {
                  one: messages.csvConfirmOne,
                  other: messages.csvConfirm,
                }),
                { number: ready.length },
              )}
            </Button>
          </Footer>
        </>
      )}

      {report && context && (
        <>
          <Result
            report={report}
            index={context.index}
            isRetrying={isImporting}
            onRetry={() => void onImport(report.waiting, report)}
          />
          {retryError && <Failed outcome={retryError} />}
          <Footer>
            <Button onPress={onClose} isDisabled={isImporting}>
              {t(messages.csvClose)}
            </Button>
            {report.created.length > 0 && (
              <Button
                variant="primary"
                accent
                isDisabled={isImporting}
                onPress={() => onShowUsers(report.created)}
              >
                {t(
                  counted(report.created.length, {
                    one: messages.csvShowNewOne,
                    other: messages.csvShowNew,
                  }),
                  { number: report.created.length },
                )}
              </Button>
            )}
          </Footer>
        </>
      )}
    </div>
  );
}

const Footer = ({ note, children }: { note?: string; children: ReactNode }) => (
  <div className="flex flex-wrap items-center justify-end gap-2">
    {note && (
      <p className="m-0 me-auto max-w-prose flex-1 basis-80 text-xs text-quanta-pigeon">
        {note}
      </p>
    )}
    {children}
  </div>
);

/** What the file looks like, with a template to start from. */
function Instructions({
  context,
}: {
  context: Parameters<typeof csvColumns>[0] | undefined;
}) {
  const t = useTranslate();
  const columns = context && csvColumns(context);
  return (
    <>
      {columns && (
        <>
          <ul className="m-0 flex list-disc flex-col gap-1 ps-5">
            <li>
              {t(messages.csvRequired, {
                columns: columns.required.join(', '),
              })}
            </li>
            <li>
              {t(messages.csvOptional, {
                columns: columns.optional.join(', '),
              })}
            </li>
            <li>{t(messages.csvPasswordHelp)}</li>
          </ul>
          <div>
            <Button
              size="S"
              onPress={() =>
                download(
                  csvBlob(
                    formatCsv([[...columns.required, ...columns.optional]]),
                  ),
                  'users-template.csv',
                )
              }
            >
              {t(messages.csvTemplate)}
            </Button>
          </div>
        </>
      )}
    </>
  );
}

function Notes({ notes }: { notes: ImportNote[] }) {
  const t = useTranslate();
  return (
    <ul className="m-0 list-none p-0 text-xs">
      {notes.map(({ message, values }) => (
        <li key={message.id}>{t(message, values)}</li>
      ))}
    </ul>
  );
}

/** What would be imported, and what is left out and why. */
function Preview({
  plan,
  ready,
  index,
  roles,
}: {
  plan: ImportPlan;
  ready: number;
  index: GroupIndex;
  roles: RoleInfo[];
}) {
  const t = useTranslate();
  const roleTitle = useRoleTitle(roles);
  const { rows, ignoredColumns, isCleaned } = plan;
  const problems = rows.filter(
    (row) => row.problems.length > 0 || row.notes.length > 0,
  );
  const [filter, setFilter] = useState<'all' | 'problems'>(
    problems.length ? 'problems' : 'all',
  );
  const [limit, setLimit] = useState(ROWS_PAGE);
  const listed = filter === 'all' ? rows : problems;
  const shown = listed.slice(0, limit);
  const blocked = rows.length - ready;

  return (
    <>
      <Notice
        variant={problems.length ? 'warning' : 'info'}
        title={
          blocked
            ? t(messages.csvSomeReady, { ready, blocked })
            : t(messages.csvAllReady, { ready })
        }
      >
        {problems.length > 0 && (
          <p className="m-0">{t(messages.csvPreviewHelp)}</p>
        )}
        {ignoredColumns.length > 0 && (
          <p className="m-0">
            {t(messages.csvIgnoredColumns, {
              columns: ignoredColumns.join(', '),
            })}
          </p>
        )}
        {rows.some((row) => !row.problems.length && !row.password) && (
          <p className="m-0">{t(messages.csvPasswordHelp)}</p>
        )}
      </Notice>
      {isCleaned && <Notice>{t(messages.csvCleaned)}</Notice>}
      {problems.length > 0 && (
        <ToggleButtonGroup
          aria-label={t(messages.csvShow)}
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[filter]}
          onSelectionChange={([key]) => {
            setFilter(key === 'problems' ? 'problems' : 'all');
            setLimit(ROWS_PAGE);
          }}
          className="self-start"
        >
          <ToggleButton id="all">
            {t(messages.csvShowAll, { number: rows.length })}
          </ToggleButton>
          <ToggleButton id="problems">
            {t(messages.csvShowProblems, { number: problems.length })}
          </ToggleButton>
        </ToggleButtonGroup>
      )}
      <Table aria-label={t(messages.csvCheckTitle)} className="max-h-[45vh]">
        <TableHeader>
          <Column id="line" width={64} resizable={false}>
            {t(messages.csvColumnLine)}
          </Column>
          <Column id="username" isRowHeader minWidth={110} resizable={false}>
            {t(messages.userUsername)}
          </Column>
          <Column id="name" minWidth={120} resizable={false}>
            {t(messages.userFullname)}
          </Column>
          <Column id="email" minWidth={160} resizable={false}>
            {t(messages.usersColumnEmail)}
          </Column>
          <Column id="roles" minWidth={100} resizable={false}>
            {t(messages.usersColumnRoles)}
          </Column>
          <Column id="groups" minWidth={100} resizable={false}>
            {t(messages.usersColumnGroups)}
          </Column>
          <Column
            id="check"
            minWidth={190}
            defaultWidth="2fr"
            resizable={false}
          >
            {t(messages.csvColumnCheck)}
          </Column>
        </TableHeader>
        <TableBody>
          {shown.map((row) => (
            <Row key={row.line} id={row.line} textValue={nameOf(row)}>
              <Cell>{row.line}</Cell>
              <Cell
                className={`
                  ${wrapping}
                  font-mono text-xs
                `}
              >
                {row.username || row.email || '—'}
              </Cell>
              <Cell className={wrapping}>{row.fullname || '—'}</Cell>
              <Cell className={wrapping}>{row.email || '—'}</Cell>
              <Cell className={wrapping}>
                {row.roles.map(roleTitle).join(', ') || '—'}
              </Cell>
              <Cell className={wrapping}>
                {row.groups.map((id) => index[id]?.title ?? id).join(', ') ||
                  '—'}
              </Cell>
              <Cell className={wrapping}>
                <div className="flex flex-col items-start gap-1">
                  {row.problems.length ? (
                    <StatusChip color="red">
                      {t(messages.csvBlocked)}
                    </StatusChip>
                  ) : row.notes.length ? (
                    <StatusChip color="yellow">
                      {t(messages.csvWarning)}
                    </StatusChip>
                  ) : (
                    <StatusChip color="green">
                      {t(messages.csvReady)}
                    </StatusChip>
                  )}
                  <Notes
                    notes={row.problems.length ? row.problems : row.notes}
                  />
                </div>
              </Cell>
            </Row>
          ))}
        </TableBody>
      </Table>
      {listed.length > shown.length && (
        <Button
          size="S"
          accent
          className="self-start"
          onPress={() => setLimit(limit + ROWS_PAGE)}
        >
          {t(messages.csvMoreRows, { number: listed.length - shown.length })}
        </Button>
      )}
    </>
  );
}

const wrapping = 'py-2 wrap-anywhere whitespace-normal';

/** Why nothing was imported, over the preview: it can be tried again. */
function Failed({ outcome }: { outcome: Outcome }) {
  const t = useTranslate();
  if (outcome.kind === 'refused') {
    return (
      <Notice
        variant="error"
        details={outcome.problems.map(({ message }) => message)}
      >
        {t(messages.csvRefused)}
      </Notice>
    );
  }
  if (outcome.kind !== 'error') return null;
  return (
    <Notice variant="error" details={[errorMessage(outcome.error, '')]}>
      {t(messages.csvImportError)} {t(toFailure(outcome.error).message)}{' '}
      {statusOf(outcome.error) === undefined && t(messages.csvMaybeImported)}
    </Notice>
  );
}

/** The lines of some rows: "20, 21, 22". */
const linesOf = (rows: readonly ImportRow[]) =>
  rows.map(({ line }) => line).join(', ');

/** How many were created, and the rows that need another look. */
function Result({
  report: { created, failed, waiting, missingGroups },
  index,
  isRetrying,
  onRetry,
}: {
  report: ImportReport;
  index: GroupIndex;
  isRetrying: boolean;
  onRetry: () => void;
}) {
  const t = useTranslate();
  const rowName = (row: ImportRow) =>
    t(messages.csvRowName, {
      line: row.line,
      name: row.username || row.email || '',
    });
  const errors = failed.map(({ row, error }) => `${rowName(row)}: ${error}`);
  const copy = useCopyDetails();
  return (
    <>
      {failed.length + waiting.length > 0 && (
        <Notice
          variant="error"
          title={t(messages.csvResult, {
            created: created.length,
            failed: failed.length,
            waiting: waiting.length,
          })}
          actions={
            <>
              {waiting.length > 0 && (
                <Button
                  size="S"
                  accent
                  isPending={isRetrying}
                  onPress={onRetry}
                >
                  {t(messages.csvRetry, { number: waiting.length })}
                </Button>
              )}
              {errors.length > 0 && (
                <Button
                  size="S"
                  onPress={() => void copy(importErrorReport(failed))}
                >
                  {t(messages.bulkCopy)}
                </Button>
              )}
              <Button
                size="S"
                onPress={() =>
                  download(
                    toImportFile([...failed.map(({ row }) => row), ...waiting]),
                    'users-not-created.csv',
                  )
                }
              >
                {t(messages.csvDownloadRest)}
              </Button>
            </>
          }
        >
          <ul className="m-0 max-h-60 list-disc overflow-y-auto ps-5">
            {errors.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
          {waiting.length > 0 && (
            <p className="m-0">
              {t(messages.csvStopped, { rows: linesOf(waiting) })}
            </p>
          )}
        </Notice>
      )}
      {missingGroups.length > 0 && (
        <Notice variant="warning" title={t(messages.csvMissingGroups)}>
          <ul className="m-0 max-h-60 list-disc overflow-y-auto ps-5">
            {missingGroups.map(({ row, groups }) => (
              <li key={row.line}>
                {rowName(row)}:{' '}
                {t(messages.csvNotAddedTo, {
                  groups: groups.map((id) => index[id]?.title ?? id).join(', '),
                })}
              </li>
            ))}
          </ul>
        </Notice>
      )}
    </>
  );
}
