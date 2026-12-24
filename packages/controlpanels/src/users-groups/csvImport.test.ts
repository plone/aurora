import { parseCsv, readCsvFile } from './csv';
import {
  importErrorReport,
  importReport,
  mergeReports,
  planImport,
  toImportFile,
  type ImportContext,
} from './csvImport';
import { buildGroupIndex } from './groupGraph';
import { mockData } from './mock/fixtures';
import type { GroupNode } from './types';

const node = (
  id: string,
  roles: string[],
  memberGroups: string[] = [],
): GroupNode => ({
  id,
  title: `The ${id}`,
  roles,
  memberGroups,
  memberCount: memberGroups.length,
  isSpecial: false,
});

const context: ImportContext = {
  viewer: { id: 'admin', roles: ['Manager'], groups: [] },
  roles: mockData.roles,
  schema: mockData.userSchema,
  // press is in news.
  index: buildGroupIndex([
    node('news', ['Editor'], ['press']),
    node('press', ['Editor', 'Reviewer']),
    node('admins', ['Manager']),
  ]),
  useEmailAsLogin: false,
  canSetPassword: true,
};
const siteAdmin = {
  ...context,
  viewer: { id: 'sara', roles: ['Site Administrator'], groups: [] },
};
const plan = (text: string, over: Partial<ImportContext> = {}) =>
  planImport(text, { ...context, ...over });
const defaults = (row: { problems: any[]; notes: any[] }) => ({
  problems: row.problems.map(({ message }) => message.id.split('.').pop()),
  notes: row.notes.map(({ message, values }) => [
    message.id.split('.').pop(),
    values.names,
  ]),
});

describe('planImport', () => {
  it('reads the columns in any order and case', () => {
    const { rows, ignoredColumns } = plan(
      'Email, Username ,shoe size,location,password\nann@x.org,ann,40,Bonn,secret',
    );
    expect(rows).toEqual([
      {
        line: 2,
        username: 'ann',
        email: 'ann@x.org',
        fullname: '',
        password: 'secret',
        roles: [],
        groups: [],
        properties: { location: 'Bonn' },
        problems: [],
        notes: [],
      },
    ]);
    expect(ignoredColumns).toEqual(['shoe size']);
  });

  it('leaves out what an exported file lists because of the groups', () => {
    const { rows, isCleaned, ignoredColumns } = plan(
      'id,username,fullname,email,roles,groups\n' +
        'ann,ann,Ann,ann@x.org,"Contributor, Editor, Member, Reviewer","AuthenticatedUsers, news, press"\n',
    );
    expect(rows[0]).toMatchObject({
      roles: ['Contributor', 'Member'],
      groups: ['press'],
      problems: [],
      notes: [],
    });
    expect(isCleaned).toBe(true);
    expect(ignoredColumns).toEqual([]);
  });

  it('keeps one of the groups of a loop', () => {
    const index = buildGroupIndex([node('a', [], ['b']), node('b', [], ['a'])]);
    const { rows } = plan('username,email,groups\nann,a@x.org,"a,b"', {
      index,
    });
    expect(rows[0].groups).toHaveLength(1);
  });

  it('says which rows have problems', () => {
    const { rows } = plan(
      'username,email\nann,\n,b@x.org\ncat,nope\ndan,d@x.org\ndan,e@x.org\nold,o@x.org\nfay,f@x.org,more',
      { existing: new Set(['old']) },
    );
    expect(rows.map((row) => defaults(row).problems)).toEqual([
      ['noEmail'],
      ['noUsername'],
      ['badEmail'],
      [],
      ['duplicate'],
      ['exists'],
      ['tooManyCells'],
    ]);
  });

  it("leaves out roles and groups the site doesn't have, or the viewer can't give", () => {
    const { rows } = planImport(
      'username,email,roles,groups\nann,a@x.org,"Member,Chief,Editor","admins,nowhere,press"\nbob,b@x.org,Editor,\n',
      siteAdmin,
    );
    expect(rows[0]).toMatchObject({ roles: ['Member'], groups: ['press'] });
    expect(defaults(rows[0]).notes).toEqual([
      ['unknownGroups', 'nowhere'],
      ['refusedGroups', 'The admins'],
      ['unknownRoles', 'Chief'],
    ]);
    expect(defaults(rows[1]).notes).toEqual([['refusedRoles', 'Editor']]);
  });

  it('never gives the roles of a group it leaves out', () => {
    const { rows } = planImport(
      'username,email,roles,groups\nann,a@x.org,"Member,Manager",admins\n',
      siteAdmin,
    );
    expect(rows[0]).toMatchObject({ roles: ['Member'], groups: [] });
  });

  it('needs no username where the email is the login', () => {
    const { rows } = plan('username,email\nann,a@x.org\nbob,a@x.org', {
      useEmailAsLogin: true,
    });
    expect(rows[0].username).toBeUndefined();
    expect(defaults(rows[1]).problems).toEqual(['duplicate']);
  });

  it.each([
    ['', 'noRows'],
    ['username,email\n', 'noRows'],
    ['username\nann', 'missingColumn'],
  ])('refuses the file %j', (text, error) => {
    expect(plan(text).error?.message.id).toMatch(new RegExp(`${error}$`));
  });
});

describe('toImportFile', () => {
  it('has a password or a link for every user', async () => {
    const { rows } = plan(
      'username,email,password,location,roles\nann,a@x.org,"s,1",,"Member,Editor"\nbob,b@x.org,,Rome,',
    );
    expect(
      parseCsv(await readCsvFile(toImportFile(rows))).map(({ cells }) => cells),
    ).toEqual([
      [
        'username',
        'email',
        'fullname',
        'password',
        'sendPasswordReset',
        'roles',
        'groups',
        'location',
      ],
      ['ann', 'a@x.org', '', 's,1', '', 'Member,Editor', '', ''],
      ['bob', 'b@x.org', '', '', '1', '', '', 'Rome'],
    ]);
  });

  it('has no usernames where the email is the login: Plone refuses them', async () => {
    const { rows } = plan('username,email\nann,a@x.org', {
      useEmailAsLogin: true,
    });
    const [header] = parseCsv(await readCsvFile(toImportFile(rows)));
    expect(header.cells).not.toContain('username');
  });
});

it('importReport tells the failed rows and the missing groups apart', () => {
  const { rows } = plan(
    'username,email,groups\nann,a@x.org,"press,admins"\nbob,b@x.org,press\ncat,c@x.org,\ndan,d@x.org,',
  );
  const report = importReport(rows, {
    rows: [
      { line: 2, userId: 'ann' },
      { line: 3, error: 'In use' },
      { line: 4, userId: 'cat' },
      { line: 5, error: '' },
    ],
    validationErrors: [],
    groups: {
      succeeded: ['admins'],
      failed: [{ id: 'press', status: 500, details: '' }],
      skipped: [],
    },
  });
  expect(report).toEqual({
    created: ['ann', 'cat'],
    failed: [{ row: rows[1], error: 'In use' }],
    waiting: [rows[3]],
    missingGroups: [{ row: rows[0], groups: ['press'] }],
  });

  expect(
    mergeReports(report, {
      created: ['dan'],
      failed: [],
      waiting: [],
      missingGroups: [],
    }),
  ).toEqual({ ...report, created: ['ann', 'cat', 'dan'], waiting: [] });
});

it('importErrorReport has no names or emails, also inside the messages', () => {
  const { rows } = plan(
    'username,email,fullname\nann,ann@x.org,Ann (Lee)\nzoé,Zoe@x.org,\nbob,b@x.org,',
  );
  const report = importErrorReport([
    { row: rows[0], error: "User ann, ann@x.org, Ann (Lee) can't: cannot" },
    { row: rows[1], error: 'zoé: zoe@x.org is used by other@y.org.' },
    { row: rows[2], error: 'The username is already in use.' },
  ]);
  expect(report).toBe(
    [
      "line 2: User [user], [user], [user] can't: cannot",
      'line 3: [user]: [user] is used by [email]',
      'line 4: The username is already in use.',
    ].join('\n'),
  );
});
