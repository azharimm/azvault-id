/**
 * Minimal RFC 4180 CSV reader/writer.
 *
 * Runs fully in the browser (and in Bun for tests): no external dependency and
 * no network access. Handles quoted fields, escaped quotes, embedded commas,
 * CRLF/LF line endings, and a leading UTF-8 BOM.
 */

export function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

export function parseCsv(input: string): string[][] {
  const text = stripBom(input);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let index = 0;

  const endField = () => {
    row.push(field);
    field = "";
  };
  const endRow = () => {
    endField();
    rows.push(row);
    row = [];
  };

  while (index < text.length) {
    const char = text[index];

    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 2;
          continue;
        }
        inQuotes = false;
        index += 1;
        continue;
      }
      field += char;
      index += 1;
      continue;
    }

    if (char === '"') {
      inQuotes = true;
      index += 1;
      continue;
    }
    if (char === ",") {
      endField();
      index += 1;
      continue;
    }
    if (char === "\r") {
      if (text[index + 1] === "\n") index += 1;
      endRow();
      index += 1;
      continue;
    }
    if (char === "\n") {
      endRow();
      index += 1;
      continue;
    }

    field += char;
    index += 1;
  }

  if (inQuotes) {
    throw new Error("CSV tidak valid: tanda kutip tidak ditutup.");
  }
  if (field.length > 0 || row.length > 0) endRow();

  // Drop the pseudo-empty trailing row produced by a final newline.
  return rows.filter(
    (current, position) =>
      !(current.length === 1 && current[0] === "" && position === rows.length - 1),
  );
}

function escapeCsvField(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function toCsv(rows: string[][]): string {
  return `${rows
    .map((row) => row.map((field) => escapeCsvField(field ?? "")).join(","))
    .join("\r\n")}\r\n`;
}

/** Canonical header key used for tolerant, case/space-insensitive matching. */
export function canonicalHeader(header: string): string {
  return stripBom(header)
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
}

export type CsvTable = {
  headers: string[];
  keys: string[];
  records: Array<Record<string, string>>;
};

/** Parses a CSV document into header-keyed records (last duplicate wins). */
export function parseCsvTable(input: string): CsvTable {
  const rows = parseCsv(input);
  const headers = rows[0] ?? [];
  const keys = headers.map(canonicalHeader);
  const records: Array<Record<string, string>> = [];

  for (const row of rows.slice(1)) {
    if (row.every((cell) => cell.trim() === "")) continue;
    const record: Record<string, string> = {};
    keys.forEach((key, position) => {
      if (!key) return;
      record[key] = row[position] ?? "";
    });
    records.push(record);
  }

  return { headers, keys, records };
}