/**
 * Small, dependency-free RFC 4180 CSV helpers. Both functions are pure so they
 * can be used in the browser and in unit tests without any DOM APIs.
 */

/**
 * Neutralize spreadsheet formula injection: a cell whose first non-space
 * character is one of = + - @ (or a tab/CR, which spreadsheets trim) would
 * be executed as a formula when the CSV is opened. Prefixing a leading
 * apostrophe forces the cell to be treated as text.
 */
function neutralizeFormula(value: string): string {
  return /^[=+\-@\t\r]/.test(value) || /^\s+[=+\-@]/.test(value) ? `'${value}` : value;
}

/** Escape one field according to RFC 4180: quote when needed, double quotes. */
function escapeField(value: string): string {
  const safe = neutralizeFormula(value);
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/**
 * Serialize rows as CSV. Cells are separated by commas, records by CRLF, and
 * fields containing a comma, quote, CR, or LF are quoted with doubled quotes.
 */
export function toCsv(rows: ReadonlyArray<ReadonlyArray<string | number | null | undefined>>): string {
  return rows
    .map((row) => row.map((cell) => escapeField(cell === null || cell === undefined ? '' : String(cell))).join(','))
    .join('\r\n');
}

/**
 * Parse RFC 4180 CSV text, including quoted commas, doubled quotes, embedded
 * newlines, CRLF/LF line endings, and an optional UTF-8 BOM.
 */
export function parseCsv(text: string): string[][] {
  const input = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let fieldTouched = false;

  const pushField = (): void => {
    row.push(field);
    field = '';
    fieldTouched = false;
  };
  const pushRow = (): void => {
    pushField();
    rows.push(row);
    row = [];
  };

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index]!;

    if (inQuotes) {
      if (char === '"') {
        if (input[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"' && !fieldTouched) {
      inQuotes = true;
      fieldTouched = true;
      continue;
    }
    if (char === ',') {
      pushField();
      continue;
    }
    if (char === '\r' || char === '\n') {
      if (char === '\r' && input[index + 1] === '\n') index += 1;
      pushRow();
      continue;
    }

    field += char;
    fieldTouched = true;
  }

  // Only emit a final record when there is data left after the last newline.
  if (fieldTouched || row.length || field) pushRow();
  return rows;
}
