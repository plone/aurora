import type { Message, MessageValues } from '../provider/messages';
import { AUTHENTICATED_USERS, ancestors, type GroupIndex } from './groupGraph';
import { csvBlob, formatCsv, parseCsv } from './csv';
import { messages } from './messages';
import { assignableRolesAtCreation, canAddToGroup } from './permissions';
import { isPseudoRole } from './roles';
import type {
  CsvUserRow,
  ImportResult,
  RoleInfo,
  UserSchema,
  Viewer,
} from './types';
import { fieldKind, profileFields } from './userForm';

/** A message to translate, with its values. */
export interface ImportNote {
  message: Message;
  values?: MessageValues;
}

export interface ImportRow extends CsvUserRow {
  password?: string;
  /** Why the row can't be imported. */
  problems: ImportNote[];
  /** What is left out of the row, which is imported without it. */
  notes: ImportNote[];
}

export interface ImportPlan {
  rows: ImportRow[];
  /** What is wrong with the file: then nothing can be imported. */
  error?: ImportNote;
  /** Columns the site has no use for. */
  ignoredColumns: string[];
  /** Roles or groups that come from other groups were left out, as in an exported file. */
  isCleaned: boolean;
}

export interface ImportContext {
  viewer: Viewer;
  roles: readonly RoleInfo[];
  schema: UserSchema;
  index: GroupIndex;
  useEmailAsLogin: boolean;
  /** `setPassword` of the driver: without it, passwords are ignored. */
  canSetPassword: boolean;
  /** The ids and usernames the site has, when they are known. */
  existing?: ReadonlySet<string>;
}

/** The profile fields a cell can hold. */
export const csvProperties = (schema: UserSchema): string[] =>
  profileFields(schema)
    .filter((field) =>
      ['text', 'textarea', 'choice'].includes(fieldKind(field) ?? ''),
    )
    .map(({ name }) => name);

const required = (context: Pick<ImportContext, 'useEmailAsLogin'>) =>
  context.useEmailAsLogin ? ['email'] : ['username', 'email'];

/** The columns an import can have: the ones it needs, and the rest. */
export function csvColumns(
  context: Pick<ImportContext, 'useEmailAsLogin' | 'canSetPassword' | 'schema'>,
): { required: string[]; optional: string[] } {
  return {
    required: required(context),
    optional: [
      'fullname',
      ...(context.canSetPassword ? ['password'] : []),
      'roles',
      'groups',
      ...csvProperties(context.schema),
    ],
  };
}

/** Columns of plone.restapi's that the panel fills in itself, or doesn't need. */
const SILENT_COLUMNS = ['id', 'username', 'sendpasswordreset'];

const listOf = (value: string) => [
  ...new Set(
    value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  ),
];

/** The groups that aren't there only because the user is in another one of them. */
function directGroups(groups: string[], index: GroupIndex): string[] {
  const kept = [...groups];
  for (const group of groups) {
    const isInherited = kept.some(
      (other) => other !== group && ancestors(other, index).has(group),
    );
    if (isInherited) kept.splice(kept.indexOf(group), 1);
  }
  return kept;
}

/**
 * What an import of the file would do, row by row. An exported file lists
 * the roles and groups users really have: the ones that only come from their
 * groups are left out, or they would become the users' own.
 */
export function planImport(text: string, context: ImportContext): ImportPlan {
  const plan: ImportPlan = { rows: [], ignoredColumns: [], isCleaned: false };
  const [header, ...records] = parseCsv(text);
  if (!header) return { ...plan, error: { message: messages.csvNoRows } };

  const names = header.cells.map((name) => name.trim());
  const columns = names.map((name) => name.toLowerCase());
  const missing = required(context).find((name) => !columns.includes(name));
  if (missing) {
    return {
      ...plan,
      error: {
        message: messages.csvMissingColumn,
        values: { column: missing },
      },
    };
  }
  const properties = csvProperties(context.schema);
  const known = csvColumns(context);
  plan.ignoredColumns = names.filter(
    (name, i) =>
      name !== '' &&
      ![...known.required, ...known.optional, ...SILENT_COLUMNS].some(
        (column) => column.toLowerCase() === columns[i],
      ),
  );
  if (records.length === 0) {
    return { ...plan, error: { message: messages.csvNoRows } };
  }

  const assignable = new Map(
    assignableRolesAtCreation(context.viewer, context.roles).map((role) => [
      role.id,
      !role.reason,
    ]),
  );
  const lines = new Map<string, number>();

  plan.rows = records.map(({ line, cells }) => {
    const cell = (name: string) => {
      const i = columns.indexOf(name.toLowerCase());
      return i < 0 ? '' : (cells[i] ?? '');
    };
    const problems: ImportNote[] = [];
    const notes: ImportNote[] = [];
    const leaveOut = (message: Message, items: string[]) => {
      if (items.length) {
        notes.push({ message, values: { names: items.join(', ') } });
      }
    };

    const email = cell('email').trim();
    const username = context.useEmailAsLogin ? '' : cell('username').trim();
    const login = username || (context.useEmailAsLogin ? email : '');
    if (cells.length > columns.length) {
      problems.push({ message: messages.csvTooManyCells });
    }
    if (!username && !context.useEmailAsLogin) {
      problems.push({ message: messages.csvNoUsername });
    }
    if (!email) problems.push({ message: messages.csvNoEmail });
    else if (!/^[^\s@]+@[^\s@]+$/.test(email)) {
      problems.push({ message: messages.csvBadEmail });
    }
    if (login) {
      const first = lines.get(login);
      if (first !== undefined) {
        problems.push({
          message: messages.csvDuplicate,
          values: { line: first },
        });
      } else {
        lines.set(login, line);
        if (context.existing?.has(login)) {
          problems.push({ message: messages.csvExists });
        }
      }
    }

    const listedGroups = listOf(cell('groups')).filter(
      (id) => id !== AUTHENTICATED_USERS,
    );
    const knownGroups = listedGroups.filter((id) => context.index[id]);
    const direct = directGroups(knownGroups, context.index);
    const groups = direct.filter(
      (id) =>
        canAddToGroup(
          context.viewer,
          id,
          { id: login, type: 'user' },
          context.index,
        ).allowed,
    );
    const titles = (ids: string[]) =>
      ids.map((id) => context.index[id]?.title ?? id);
    leaveOut(
      messages.csvUnknownGroups,
      listedGroups.filter((id) => !context.index[id]),
    );
    leaveOut(
      messages.csvRefusedGroups,
      titles(direct.filter((id) => !groups.includes(id))),
    );

    // Also the roles of a group the user can't be added to: they were never
    // the user's own.
    const inherited = new Set(
      knownGroups.flatMap((id) => context.index[id].roles),
    );
    const listedRoles = listOf(cell('roles')).filter(
      (role) => !isPseudoRole(role),
    );
    const ownRoles = listedRoles.filter((role) => !inherited.has(role));
    leaveOut(
      messages.csvUnknownRoles,
      ownRoles.filter((role) => !assignable.has(role)),
    );
    leaveOut(
      messages.csvRefusedRoles,
      ownRoles.filter((role) => assignable.get(role) === false),
    );
    if (
      ownRoles.length < listedRoles.length ||
      direct.length < knownGroups.length
    ) {
      plan.isCleaned = true;
    }

    const password = context.canSetPassword ? cell('password') : '';
    return {
      line,
      ...(username ? { username } : {}),
      email,
      fullname: cell('fullname').trim(),
      ...(password ? { password } : {}),
      roles: ownRoles.filter((role) => assignable.get(role)),
      groups,
      properties: Object.fromEntries(
        properties
          .map((name) => [name, cell(name).trim()])
          .filter(([, value]) => value),
      ),
      problems,
      notes,
    };
  });
  return plan;
}

/**
 * The file to import, from the rows of the plan: `importUsersCsv` answers
 * for each of them, in the same order. Plone wants a password for every
 * user, or to send them a link to choose one.
 */
export function toImportFile(rows: readonly ImportRow[]): Blob {
  const properties = [
    ...new Set(rows.flatMap((row) => Object.keys(row.properties))),
  ];
  const hasUsernames = rows.some((row) => row.username);
  return csvBlob(
    formatCsv([
      [
        ...(hasUsernames ? ['username'] : []),
        'email',
        'fullname',
        'password',
        'sendPasswordReset',
        'roles',
        'groups',
        ...properties,
      ],
      ...rows.map((row) => [
        ...(hasUsernames ? [row.username ?? ''] : []),
        row.email ?? '',
        row.fullname ?? '',
        row.password ?? '',
        row.password ? '' : '1',
        row.roles.join(','),
        row.groups.join(','),
        ...properties.map((name) => row.properties[name] ?? ''),
      ]),
    ]),
  );
}

export interface ImportReport {
  /** The new users' ids. */
  created: string[];
  /** The users who weren't created, with Plone's reason. */
  failed: Array<{ row: ImportRow; error: string }>;
  /** Plone stops at some errors, and doesn't get to these. */
  waiting: ImportRow[];
  /** The users who were created, but aren't in all their groups. */
  missingGroups: Array<{ row: ImportRow; groups: string[] }>;
}

/** What came of the rows that were sent. */
export function importReport(
  rows: readonly ImportRow[],
  result: ImportResult,
): ImportReport {
  const failedGroups = new Set(result.groups.failed.map(({ id }) => id));
  const report: ImportReport = {
    created: [],
    failed: [],
    waiting: [],
    missingGroups: [],
  };
  rows.forEach((row, i) => {
    const answer = result.rows[i];
    if (!answer?.userId) {
      if (answer?.error) report.failed.push({ row, error: answer.error });
      else report.waiting.push(row);
      return;
    }
    report.created.push(answer.userId);
    const groups = row.groups.filter((id) => failedGroups.has(id));
    if (groups.length) report.missingGroups.push({ row, groups });
  });
  return report;
}

const EMAIL = /[^\s@"'<>(),;:]+@[^\s@"'<>(),;:]+/g;
const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * What "Copy error details" copies: the lines of the file and Plone's
 * messages, without the names and emails of the users.
 */
export function importErrorReport(failed: ImportReport['failed']): string {
  return failed
    .map(({ row, error }) => {
      const names = [row.username, row.email, row.fullname]
        .filter((name): name is string => Boolean(name))
        // A name inside another one goes last.
        .sort((a, b) => b.length - a.length)
        .map(escapeRegExp);
      const text = names.length
        ? error.replace(
            // Only whole names: "ann" isn't part of "cannot".
            new RegExp(
              `(?<![\\p{L}\\p{N}])(?:${names.join('|')})(?![\\p{L}\\p{N}])`,
              'giu',
            ),
            '[user]',
          )
        : error;
      return `line ${row.line}: ${text.replace(EMAIL, '[email]')}`;
    })
    .join('\n');
}

/** The report of an import and of the one that tried its waiting rows again. */
export const mergeReports = (
  before: ImportReport,
  after: ImportReport,
): ImportReport => ({
  created: [...before.created, ...after.created],
  failed: [...before.failed, ...after.failed],
  waiting: after.waiting,
  missingGroups: [...before.missingGroups, ...after.missingGroups],
});
