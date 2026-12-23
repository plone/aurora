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
  Heading,
  Modal,
  Row,
  Table,
  TableBody,
  TableHeader,
} from '@plone/quanta';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import { errorMessage, statusOf } from '../../../shared/restapi/request';
import { useDriverData } from '../../../shared/useDriverData';
import { csvBlob, formatCsv, readCsvFile } from '../../csv';
import {
  csvColumns,
  importReport,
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
import { messages } from '../../messages';
import type {
  CsvProblem,
  RoleInfo,
  UsersGroupsSettings,
  Viewer,
} from '../../types';
import { useRoleTitle } from '../../useRoleTitle';
import { Notice } from '../Notice/Notice';

/** Every user, to tell who the site already has: only without "many users". */
const ALL_USERS = 10_000;
/** More rows would make the dialog slow, and nobody reads them all. */
const ROWS_SHOWN = 100;

export interface CsvImportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  viewer: Viewer;
  settings: UsersGroupsSettings;
  roles: RoleInfo[];
  /** Called when users were created, or may have been. The dialog stays open with the result. */
  onImported: () => void;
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
  isImporting,
  setIsImporting,
}: Omit<CsvImportDialogProps, 'isOpen'> & {
  isImporting: boolean;
  setIsImporting: (isImporting: boolean) => void;
}) {
  const t = useTranslate();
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

  const onSelect = async (files: FileList | null) => {
    const chosen = files?.[0];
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

  const onImport = async () => {
    if (!driver.importUsersCsv || isImporting) return;
    setIsImporting(true);
    setOutcome(undefined);
    try {
      const result = await driver.importUsersCsv(toImportFile(ready));
      if (result.validationErrors.length) {
        setOutcome({ kind: 'refused', problems: result.validationErrors });
      } else {
        const report = importReport(ready, result);
        setOutcome({ kind: 'done', report });
        if (report.created > 0) onImported();
      }
    } catch (reason) {
      setOutcome({ kind: 'error', error: reason });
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

  const picker = (label: string, isPrimary = false) => (
    <FileTrigger
      acceptedFileTypes={['.csv', 'text/csv']}
      onSelect={(files) => void onSelect(files)}
    >
      <Button
        {...(isPrimary ? { variant: 'primary', accent: true } : {})}
        isDisabled={isImporting}
      >
        {label}
      </Button>
    </FileTrigger>
  );

  return (
    <div className="flex flex-col gap-4 text-sm">
      <div ref={heading} tabIndex={-1} className="outline-none">
        <Heading slot="title" className="m-0 text-xl font-semibold">
          {t(messages.csvImportTitle)}
        </Heading>
      </div>

      {error && (
        <div className="flex flex-col items-start gap-3">
          <Notice variant="error" details={[toFailure(error).details]}>
            {t(messages.usersLoadError)} {t(toFailure(error).message)}
          </Notice>
          <Button onPress={() => void reload()}>
            {t(messages.usersRetry)}
          </Button>
        </div>
      )}
      {hasReadError && (
        <Notice variant="error">{t(messages.csvReadError)}</Notice>
      )}

      {step === 'choose' && (
        <>
          <Instructions context={context} />
          <p role="status" className="m-0">
            {file && !error && t(messages.csvReading)}
          </p>
          <Footer>
            <Button onPress={onClose}>{t(messages.userCancel)}</Button>
            {picker(t(messages.csvChoose), true)}
          </Footer>
        </>
      )}

      {step === 'preview' && plan && context && file && (
        <>
          <p className="m-0 font-semibold wrap-anywhere">{file.name}</p>
          {plan.error ? (
            <Notice variant="error">
              {t(plan.error.message, plan.error.values)}
            </Notice>
          ) : (
            <Preview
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
          <Footer>
            <Button onPress={onClose} isDisabled={isImporting}>
              {t(messages.userCancel)}
            </Button>
            {picker(t(messages.csvChooseOther))}
            <Button
              variant="primary"
              accent
              isDisabled={ready.length === 0}
              isPending={isImporting}
              onPress={() => void onImport()}
            >
              {t(messages.csvConfirm, { number: ready.length })}
            </Button>
          </Footer>
        </>
      )}

      {outcome?.kind === 'done' && context && (
        <>
          <Result report={outcome.report} index={context.index} />
          <Footer>
            <Button variant="primary" accent onPress={onClose}>
              {t(messages.csvClose)}
            </Button>
          </Footer>
        </>
      )}
    </div>
  );
}

const Footer = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap justify-end gap-2">{children}</div>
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
      <p className="m-0">{t(messages.csvIntro)}</p>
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
  const shown = useMemo(() => {
    if (rows.length <= ROWS_SHOWN) return rows;
    const weight = (row: ImportRow) =>
      row.problems.length ? 0 : row.notes.length ? 1 : 2;
    return [...rows]
      .sort((a, b) => weight(a) - weight(b) || a.line - b.line)
      .slice(0, ROWS_SHOWN);
  }, [rows]);

  return (
    <>
      <div className="flex flex-col gap-1">
        <p role="status" className="m-0">
          {t(messages.csvPreview, { ready, blocked: rows.length - ready })}
        </p>
        {isCleaned && <p className="m-0">{t(messages.csvCleaned)}</p>}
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
        {shown.length < rows.length && (
          <p className="m-0">
            {t(messages.csvRowsShown, {
              number: shown.length,
              total: rows.length,
            })}
          </p>
        )}
      </div>
      <Table aria-label={t(messages.csvImportTitle)} className="max-h-[45vh]">
        <TableHeader>
          <Column id="line" width={72} resizable={false}>
            {t(messages.csvColumnLine)}
          </Column>
          <Column id="name" isRowHeader minWidth={150} resizable={false}>
            {t(messages.usersColumnName)}
          </Column>
          <Column
            id="check"
            minWidth={200}
            defaultWidth="2fr"
            resizable={false}
          >
            {t(messages.csvColumnCheck)}
          </Column>
          <Column id="email" minWidth={170} resizable={false}>
            {t(messages.usersColumnEmail)}
          </Column>
          <Column id="groups" minWidth={120} resizable={false}>
            {t(messages.usersColumnGroups)}
          </Column>
          <Column id="roles" minWidth={120} resizable={false}>
            {t(messages.usersColumnRoles)}
          </Column>
        </TableHeader>
        <TableBody>
          {shown.map((row) => (
            <Row key={row.line} id={row.line} textValue={nameOf(row)}>
              <Cell>{row.line}</Cell>
              <Cell className={wrapping}>
                <span className="font-medium">{nameOf(row)}</span>
                {row.fullname && row.username && (
                  <span className="block text-xs text-quanta-pigeon">
                    {row.username}
                  </span>
                )}
              </Cell>
              <Cell className={wrapping}>
                {row.problems.length > 0 ? (
                  <>
                    <strong className="font-medium text-quanta-candy">
                      {t(messages.csvBlocked)}
                    </strong>
                    <Notes notes={row.problems} />
                  </>
                ) : (
                  <>
                    {t(messages.csvReady)}
                    <Notes notes={row.notes} />
                  </>
                )}
              </Cell>
              <Cell className={wrapping}>{row.email}</Cell>
              <Cell className={wrapping}>
                {row.groups.map((id) => index[id]?.title ?? id).join(', ')}
              </Cell>
              <Cell className={wrapping}>
                {row.roles.map(roleTitle).join(', ')}
              </Cell>
            </Row>
          ))}
        </TableBody>
      </Table>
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

/** How many were created, and the rows that need another look. */
function Result({
  report: { created, failed, missingGroups },
  index,
}: {
  report: ImportReport;
  index: GroupIndex;
}) {
  const t = useTranslate();
  const list = (
    title: string,
    items: Array<{ row: ImportRow; text: string }>,
  ) =>
    items.length > 0 && (
      <section className="mt-2">
        <h3 className="m-0 text-sm font-semibold">{title}</h3>
        <ul className="m-0 max-h-60 list-none overflow-y-auto p-0">
          {items.map(({ row, text }) => (
            <li key={row.line}>
              <strong className="font-medium">
                {t(messages.csvRowName, {
                  line: row.line,
                  name: row.username || row.email || '',
                })}
                :
              </strong>{' '}
              {text}
            </li>
          ))}
        </ul>
      </section>
    );
  return (
    <Notice variant={failed.length || missingGroups.length ? 'error' : 'info'}>
      <p role="status" className="m-0 font-semibold">
        {t(messages.csvResult, { created, failed: failed.length })}
      </p>
      {list(
        t(messages.csvFailedRows),
        failed.map(({ row, error }) => ({
          row,
          text: error || t(messages.failureOther),
        })),
      )}
      {list(
        t(messages.csvMissingGroups),
        missingGroups.map(({ row, groups }) => ({
          row,
          text: groups.map((id) => index[id]?.title ?? id).join(', '),
        })),
      )}
    </Notice>
  );
}
