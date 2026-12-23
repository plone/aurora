export interface CsvRecord {
  /** Where the row starts in the file, from 1. */
  line: number;
  cells: string[];
}

/** The text of a CSV file. Spreadsheets on Windows may not save it as UTF-8. */
export async function readCsvFile(file: Blob): Promise<string> {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/** The separator of the header: spreadsheets use `;` where `,` is the decimal separator. */
function separatorOf(text: string): string {
  const header = text.split(/[\r\n]/, 1)[0];
  const count = (separator: string) => header.split(separator).length;
  return [',', ';', '\t'].reduce((best, separator) =>
    count(separator) > count(best) ? separator : best,
  );
}

/** The rows of a CSV text, with quotes and line breaks in cells. Empty rows are left out. */
export function parseCsv(input: string): CsvRecord[] {
  const text = input.replace(/^\uFEFF/, '');
  const separator = separatorOf(text);
  const records: CsvRecord[] = [];
  let line = 1;
  let start = 1;
  let cells: string[] = [];
  let cell = '';
  let isQuoted = false;

  const endRow = () => {
    cells.push(cell);
    if (cells.some((value) => value.trim() !== '')) {
      records.push({ line: start, cells });
    }
    cells = [];
    cell = '';
  };

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const isBreak = char === '\n' || (char === '\r' && text[i + 1] !== '\n');
    if (isBreak) line++;
    if (isQuoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else isQuoted = false;
    } else if (char === '"' && cell === '') isQuoted = true;
    else if (char === separator) {
      cells.push(cell);
      cell = '';
    } else if (isBreak) {
      endRow();
      start = line;
    } else if (char !== '\r') cell += char;
  }
  endRow();
  return records;
}

/** A CSV text that both Python's `csv` module and `parseCsv` read back. */
export function formatCsv(rows: ReadonlyArray<readonly string[]>): string {
  return rows
    .map(
      (row) =>
        `${row
          .map((value) =>
            /[",;\t\r\n]|^\s|\s$/.test(value)
              ? `"${value.replaceAll('"', '""')}"`
              : value,
          )
          .join(',')}\r\n`,
    )
    .join('');
}

/** A CSV file. Plone refuses the type with a `charset`. */
export const csvBlob = (text: string) => new Blob([text], { type: 'text/csv' });
