import { formatCsv, parseCsv, readCsvFile } from './csv';

describe('parseCsv', () => {
  it('reads quotes, and separators and line breaks inside them', () => {
    expect(parseCsv('a,b\r\n"x, ""y""","1\n2"\r\nz,\r\n')).toEqual([
      { line: 1, cells: ['a', 'b'] },
      { line: 2, cells: ['x, "y"', '1\n2'] },
      { line: 4, cells: ['z', ''] },
    ]);
  });

  it('leaves out empty rows, but counts their lines', () => {
    expect(parseCsv('a,b\n\n,\n1,2')).toEqual([
      { line: 1, cells: ['a', 'b'] },
      { line: 4, cells: ['1', '2'] },
    ]);
    expect(parseCsv('')).toEqual([]);
  });

  it.each([
    ['semicolons', '\uFEFFa;b\r1;2,5'],
    ['tabs', 'a\tb\n1\t2,5'],
  ])('reads files with %s, as spreadsheets save them', (_, text) => {
    expect(parseCsv(text).map(({ cells }) => cells)).toEqual([
      ['a', 'b'],
      ['1', '2,5'],
    ]);
  });
});

it('formatCsv is read back the same', () => {
  const rows = [
    ['a', 'b;c', 'd'],
    ['"q"', 'x, y', ' 1\n2 '],
  ];
  expect(parseCsv(formatCsv(rows)).map(({ cells }) => cells)).toEqual(rows);
});

it('readCsvFile reads UTF-8, and Windows files', async () => {
  const bytes = (...values: number[]) =>
    ({ arrayBuffer: async () => new Uint8Array(values).buffer }) as Blob;
  expect(await readCsvFile(bytes(0xc3, 0xbc))).toBe('ü');
  expect(await readCsvFile(bytes(0xfc))).toBe('ü');
});
