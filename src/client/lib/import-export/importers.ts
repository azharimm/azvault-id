import type {
  VaultApiSecretItem,
  VaultItem,
  VaultLoginItem,
  VaultSecureNoteItem,
} from "../crypto/types";
import { createEmptyItem, normalizeItem } from "../vault/items";
import {
  canonicalHeader,
  parseCsv,
  parseCsvTable,
  stripBom,
  type CsvTable,
} from "./csv";
import { isZipBytes, readZipEntry, ZipFormatError } from "./zip";

/**
 * Client-side migration parsers for the import wizard.
 *
 * Supported sources:
 * - Bitwarden JSON export and Bitwarden CSV export
 * - 1Password CSV and 1PUX (ZIP) export
 * - Chrome / Edge CSV export
 * - Firefox CSV export
 * - AzVault plaintext JSON/CSV export (round-trip)
 *
 * Every parser maps to the existing three item types and runs entirely in
 * memory. Nothing here touches the network or the filesystem.
 */

export type ImportSource =
  | "bitwarden"
  | "onepassword"
  | "chrome"
  | "firefox"
  | "azvault";

export type ImportFileFormat = "csv" | "json" | "1pux";

export type ColumnMapping = {
  sourceColumn: string;
  targetField: string;
  description?: string;
};

export type ImportPreview = {
  source: ImportSource;
  label: string;
  format: ImportFileFormat;
  headers: string[];
  mapping: ColumnMapping[];
  items: VaultItem[];
  skipped: number;
  warnings: string[];
};

export class ImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImportError";
  }
}

export const IMPORT_SOURCE_LABEL: Record<ImportSource, string> = {
  bitwarden: "Bitwarden",
  onepassword: "1Password",
  chrome: "Chrome / Edge",
  firefox: "Firefox",
  azvault: "AzVault",
};

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function isTruthy(value: string | undefined): boolean {
  if (!value) return false;
  const normalized = value.trim().toLowerCase();
  return (
    normalized === "1" ||
    normalized === "true" ||
    normalized === "yes" ||
    normalized === "y"
  );
}

function splitTags(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split(/[,;|]/)
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function appendNotes(notes: string, extra: string): string {
  const trimmedExtra = extra.trim();
  if (!trimmedExtra) return notes;
  return notes.trim() ? `${notes}\n\n${trimmedExtra}` : trimmedExtra;
}

export function titleFromUrl(url: string): string {
  if (!url.trim()) return "";
  try {
    const parsed = new URL(
      /^[a-z][a-z0-9+.-]*:\/\//i.test(url) ? url : `https://${url}`,
    );
    return parsed.hostname.replace(/^www\./i, "");
  } catch {
    return url.trim();
  }
}

function makeLogin(
  fields: Partial<VaultLoginItem> & { title: string },
): VaultLoginItem {
  const base = createEmptyItem("login") as VaultLoginItem;
  return normalizeItem({
    ...base,
    ...fields,
    type: "login",
    title: fields.title,
  }) as VaultLoginItem;
}

function makeNote(
  title: string,
  content: string,
  extra: Partial<VaultSecureNoteItem> = {},
): VaultSecureNoteItem {
  const base = createEmptyItem("secure_note") as VaultSecureNoteItem;
  return normalizeItem({
    ...base,
    ...extra,
    type: "secure_note",
    title: title || "Tanpa judul",
    content,
  }) as VaultSecureNoteItem;
}

function makeApiSecret(
  fields: Partial<VaultApiSecretItem> & { title: string },
): VaultApiSecretItem {
  const base = createEmptyItem("api_secret") as VaultApiSecretItem;
  return normalizeItem({
    ...base,
    ...fields,
    type: "api_secret",
    title: fields.title,
  }) as VaultApiSecretItem;
}

function environmentValue(
  value: string | undefined,
): VaultApiSecretItem["environment"] {
  const normalized = (value ?? "").trim().toLowerCase();
  if (normalized === "prod" || normalized === "production") return "prod";
  if (normalized === "staging" || normalized === "stage") return "staging";
  if (normalized === "dev" || normalized === "development") return "dev";
  return undefined;
}

function summarizeCustomFields(fields: unknown): string {
  if (!Array.isArray(fields)) return "";
  const lines: string[] = [];
  for (const field of fields) {
    if (!isRecord(field)) continue;
    const name = asString(field.name).trim();
    if (!name) continue;
    const value = asString(field.value);
    lines.push(`${name}: ${value}`);
  }
  return lines.join("\n");
}

function summarizeCard(card: unknown): string {
  if (!isRecord(card)) return "";
  const lines: string[] = [];
  if (asString(card.cardholderName)) {
    lines.push(`Cardholder: ${asString(card.cardholderName)}`);
  }
  if (asString(card.brand)) lines.push(`Brand: ${asString(card.brand)}`);
  if (asString(card.number)) lines.push(`Number: ${asString(card.number)}`);
  const month = asString(card.expMonth);
  const year = asString(card.expYear);
  if (month || year) lines.push(`Expiry: ${month}/${year}`);
  if (asString(card.code)) lines.push(`CVV: ${asString(card.code)}`);
  return lines.join("\n");
}

function summarizeIdentity(identity: unknown): string {
  if (!isRecord(identity)) return "";
  const pairs: Array<[string, string]> = [
    ["Nama", asString(identity.firstName) + " " + asString(identity.lastName)],
    ["Email", asString(identity.email)],
    ["Telepon", asString(identity.phone)],
    ["Alamat", asString(identity.address1)],
    ["Kota", asString(identity.city)],
    ["Negara", asString(identity.country)],
  ];
  return pairs
    .map(([label, value]) => [label, value.trim()] as const)
    .filter(([, value]) => value.length > 0)
    .map(([label, value]) => `${label}: ${value}`)
    .join("\n");
}

type ParsedBody = {
  headers: string[];
  mapping: ColumnMapping[];
  items: VaultItem[];
  skipped: number;
  warnings: string[];
};

function pick(record: Record<string, string>, ...keys: string[]): string {
  for (const key of keys) {
    const value = record[canonicalHeader(key)];
    if (value !== undefined && value !== "") return value;
  }
  return "";
}

const BITWARDEN_JSON_MAPPING: ColumnMapping[] = [
  { sourceColumn: "name", targetField: "title" },
  { sourceColumn: "login.username", targetField: "username" },
  { sourceColumn: "login.password", targetField: "password" },
  { sourceColumn: "login.uris[0].uri", targetField: "url" },
  { sourceColumn: "login.totp", targetField: "totpSecret" },
  { sourceColumn: "notes", targetField: "notes" },
  { sourceColumn: "fields[]", targetField: "notes (custom fields)" },
  { sourceColumn: "favorite", targetField: "favorite" },
  {
    sourceColumn: "type 2 / 3 / 4",
    targetField: "secure_note",
    description: "Catatan, kartu, dan identitas menjadi Secure Note.",
  },
];

function parseBitwardenJson(text: string): ParsedBody {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripBom(text));
  } catch {
    throw new ImportError("File JSON Bitwarden tidak dapat di-parse.");
  }

  const list = Array.isArray(parsed)
    ? parsed
    : isRecord(parsed) && Array.isArray(parsed.items)
      ? parsed.items
      : null;
  if (!list) {
    throw new ImportError(
      "Struktur JSON Bitwarden tidak dikenali (array items tidak ditemukan).",
    );
  }

  const items: VaultItem[] = [];
  const warnings: string[] = [];
  let skipped = 0;

  for (const raw of list) {
    if (!isRecord(raw)) {
      skipped += 1;
      continue;
    }
    const title = asString(raw.name).trim() || "Tanpa judul";
    const notes = asString(raw.notes);
    const favorite = raw.favorite === true;
    const custom = summarizeCustomFields(raw.fields);
    const type = typeof raw.type === "number" ? raw.type : Number.NaN;

    if (type === 1) {
      const login = isRecord(raw.login) ? raw.login : {};
      const uris = Array.isArray(login.uris) ? login.uris : [];
      const url =
        uris
          .map((entry) => (isRecord(entry) ? asString(entry.uri) : ""))
          .find((value) => value.trim().length > 0) ?? "";
      items.push(
        makeLogin({
          title,
          username: asString(login.username),
          password: asString(login.password),
          url,
          totpSecret: asString(login.totp),
          notes: appendNotes(notes, custom),
          favorite,
        }),
      );
      continue;
    }
    if (type === 2) {
      items.push(makeNote(title, appendNotes(notes, custom)));
      continue;
    }
    if (type === 3) {
      items.push(makeNote(title, appendNotes(notes, summarizeCard(raw.card))));
      warnings.push(`Kartu "${title}" diimpor sebagai Secure Note.`);
      continue;
    }
    if (type === 4) {
      items.push(
        makeNote(title, appendNotes(notes, summarizeIdentity(raw.identity))),
      );
      warnings.push(`Identitas "${title}" diimpor sebagai Secure Note.`);
      continue;
    }

    skipped += 1;
    warnings.push(`Item "${title}" memiliki tipe Bitwarden tak dikenal.`);
  }

  return {
    headers: ["name", "login", "notes", "fields", "favorite", "type"],
    mapping: BITWARDEN_JSON_MAPPING,
    items,
    skipped,
    warnings,
  };
}

const BITWARDEN_CSV_MAPPING: ColumnMapping[] = [
  { sourceColumn: "name", targetField: "title" },
  { sourceColumn: "folder", targetField: "tags" },
  { sourceColumn: "favorite", targetField: "favorite" },
  { sourceColumn: "login_username", targetField: "username" },
  { sourceColumn: "login_password", targetField: "password" },
  { sourceColumn: "login_uri", targetField: "url" },
  { sourceColumn: "login_totp", targetField: "totpSecret" },
  { sourceColumn: "notes", targetField: "notes" },
  { sourceColumn: "fields", targetField: "notes (custom fields)" },
  { sourceColumn: "type", targetField: "item type" },
];

function parseBitwardenCsv(table: CsvTable): ParsedBody {
  const items: VaultItem[] = [];
  const warnings: string[] = [];
  let skipped = 0;

  for (const record of table.records) {
    const title = pick(record, "name", "title");
    const password = pick(record, "login_password", "password");
    const notes = pick(record, "notes");
    const type = pick(record, "type").trim().toLowerCase();
    const folder = pick(record, "folder").trim();
    const custom = pick(record, "fields");

    if (!title && !password && !notes) {
      skipped += 1;
      continue;
    }

    if (type === "note") {
      items.push(makeNote(title, appendNotes(notes, custom)));
      continue;
    }
    if (type === "card" || type === "identity") {
      items.push(makeNote(title, appendNotes(notes, custom)));
      warnings.push(`"${title}" (${type}) diimpor sebagai Secure Note.`);
      continue;
    }

    items.push(
      makeLogin({
        title: title || "Tanpa judul",
        username: pick(record, "login_username", "username"),
        password,
        url: pick(record, "login_uri", "url"),
        totpSecret: pick(record, "login_totp", "totp"),
        notes: appendNotes(notes, custom),
        tags: folder ? [folder] : [],
        favorite: isTruthy(pick(record, "favorite")),
      }),
    );
  }

  return {
    headers: table.headers,
    mapping: BITWARDEN_CSV_MAPPING,
    items,
    skipped,
    warnings,
  };
}

const ONEPASSWORD_MAPPING: ColumnMapping[] = [
  { sourceColumn: "Title", targetField: "title" },
  { sourceColumn: "Url", targetField: "url" },
  { sourceColumn: "Username", targetField: "username" },
  { sourceColumn: "Password", targetField: "password" },
  { sourceColumn: "OTPAuth", targetField: "totpSecret" },
  { sourceColumn: "Notes", targetField: "notes" },
  { sourceColumn: "Tags", targetField: "tags" },
  { sourceColumn: "Favorite", targetField: "favorite" },
  {
    sourceColumn: "Type",
    targetField: "item type",
    description: "Tipe catatan menjadi Secure Note.",
  },
];

function parseOnePasswordCsv(table: CsvTable): ParsedBody {
  const items: VaultItem[] = [];
  let skipped = 0;

  for (const record of table.records) {
    const title = pick(record, "title", "name");
    const password = pick(record, "password");
    const notes = pick(record, "notes");
    const type = pick(record, "type").trim().toLowerCase();
    const tags = splitTags(pick(record, "tags"));
    const favorite = isTruthy(pick(record, "favorite"));
    const archived = isTruthy(pick(record, "archived"));

    if (!title && !password && !notes) {
      skipped += 1;
      continue;
    }

    const itemTags = archived ? [...tags, "archived"] : tags;

    if (type === "secure note" || type === "note" || type === "securenote") {
      items.push(
        makeNote(title || "Tanpa judul", notes, {
          tags: itemTags,
          favorite,
        }),
      );
      continue;
    }

    items.push(
      makeLogin({
        title: title || "Tanpa judul",
        username: pick(record, "username"),
        password,
        url: pick(record, "url", "website"),
        totpSecret: pick(record, "otpauth", "otp", "totp"),
        notes,
        tags: itemTags,
        favorite,
      }),
    );
  }

  return {
    headers: table.headers,
    mapping: ONEPASSWORD_MAPPING,
    items,
    skipped,
    warnings: [],
  };
}

const ONEPASSWORD_1PUX_MAPPING: ColumnMapping[] = [
  { sourceColumn: "overview.title", targetField: "title" },
  { sourceColumn: "overview.url", targetField: "url" },
  { sourceColumn: "details.loginFields", targetField: "username / password" },
  { sourceColumn: "details.sections[].totp", targetField: "totpSecret" },
  { sourceColumn: "details.notesPlain", targetField: "notes / content" },
  { sourceColumn: "overview.tags", targetField: "tags" },
  { sourceColumn: "favIndex", targetField: "favorite" },
  {
    sourceColumn: "categoryUuid",
    targetField: "item type",
    description: "Catatan, kartu, dan identitas menjadi Secure Note.",
  },
];

const ONEPASSWORD_CATEGORIES: Record<string, string> = {
  "002": "Credit Card",
  "004": "Identity",
  "100": "Software License",
  "101": "Bank Account",
  "102": "Database",
  "103": "Driver License",
  "104": "Outdoor License",
  "105": "Membership",
  "106": "Passport",
  "107": "Reward Program",
  "108": "Social Security Number",
  "109": "Wireless Router",
  "110": "Server",
  "111": "Email Account",
  "113": "Medical Record",
  "114": "SSH Key",
};

function format1puxFieldValue(value: unknown): {
  kind: "totp" | "text" | "empty";
  text: string;
} {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed ? { kind: "text", text: trimmed } : { kind: "empty", text: "" };
  }
  if (!isRecord(value)) return { kind: "empty", text: "" };
  if (typeof value.totp === "string" && value.totp.trim()) {
    return { kind: "totp", text: value.totp.trim() };
  }
  for (const key of [
    "string",
    "concealed",
    "email",
    "url",
    "phone",
    "creditCardNumber",
    "reference",
  ]) {
    const candidate = value[key];
    if (typeof candidate === "string" && candidate.trim()) {
      return { kind: "text", text: candidate.trim() };
    }
  }
  if (typeof value.monthYear === "number" && value.monthYear > 0) {
    const raw = String(value.monthYear);
    if (raw.length === 6) {
      return { kind: "text", text: `${raw.slice(4)}/${raw.slice(0, 4)}` };
    }
    return { kind: "text", text: raw };
  }
  if (typeof value.date === "number" && Number.isFinite(value.date)) {
    return {
      kind: "text",
      text: new Date(value.date * 1000).toISOString().slice(0, 10),
    };
  }
  if (isRecord(value.address)) {
    const addr = value.address;
    const parts = ["street", "city", "state", "zip", "country"]
      .map((part) => asString(addr[part]).trim())
      .filter(Boolean);
    if (parts.length > 0) return { kind: "text", text: parts.join(", ") };
  }
  return { kind: "empty", text: "" };
}

function parseOnePassword1puxData(rawText: string): ParsedBody {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripBom(rawText));
  } catch {
    throw new ImportError(
      "File JSON export.data dalam .1pux tidak dapat di-parse.",
    );
  }

  if (!isRecord(parsed) || !Array.isArray(parsed.accounts)) {
    throw new ImportError("Struktur export.data 1Password tidak dikenali.");
  }

  const items: VaultItem[] = [];
  const warnings: string[] = [];
  let skipped = 0;

  for (const account of parsed.accounts) {
    if (!isRecord(account) || !Array.isArray(account.vaults)) continue;
    for (const vault of account.vaults) {
      if (!isRecord(vault) || !Array.isArray(vault.items)) continue;
      for (const raw of vault.items) {
        if (!isRecord(raw)) {
          skipped += 1;
          continue;
        }
        const state = asString(raw.state).trim().toLowerCase();
        if (state === "trashed" || state === "deleted") {
          skipped += 1;
          continue;
        }

        const overview = isRecord(raw.overview) ? raw.overview : {};
        const details = isRecord(raw.details) ? raw.details : {};
        const category = asString(raw.categoryUuid).trim();

        const urlsList: string[] = [];
        const primaryUrl = asString(overview.url).trim();
        if (primaryUrl) urlsList.push(primaryUrl);
        if (Array.isArray(overview.urls)) {
          for (const entry of overview.urls) {
            const candidate = isRecord(entry)
              ? asString(entry.url).trim()
              : asString(entry).trim();
            if (candidate && !urlsList.includes(candidate)) {
              urlsList.push(candidate);
            }
          }
        }
        const url = urlsList[0] ?? "";
        const extraUrlsNote =
          urlsList.length > 1
            ? `URL tambahan:\n${urlsList.slice(1).join("\n")}`
            : "";

        const rawTitle = asString(overview.title).trim();
        const title = rawTitle || titleFromUrl(url) || "Tanpa judul";

        const rawTags = Array.isArray(overview.tags)
          ? overview.tags.map(asString).map((tag) => tag.trim()).filter(Boolean)
          : [];
        const tags =
          state === "archived" && !rawTags.includes("archived")
            ? [...rawTags, "archived"]
            : rawTags;
        const favorite = typeof raw.favIndex === "number" && raw.favIndex > 0;

        let username = "";
        let password = asString(details.password);
        const extraLoginLines: string[] = [];

        if (Array.isArray(details.loginFields)) {
          for (const field of details.loginFields) {
            if (!isRecord(field)) continue;
            const value = asString(field.value);
            if (!value) continue;
            const designation = asString(field.designation).toLowerCase();
            const fieldType = asString(field.fieldType).toUpperCase();
            const fieldName = asString(field.name || field.id);

            if ((designation === "username" || (!designation && fieldType === "T" && !username)) && !username) {
              username = value;
            } else if ((designation === "password" || (!designation && fieldType === "P" && !password)) && !password) {
              password = value;
            } else {
              extraLoginLines.push(`${fieldName || "Field"}: ${value}`);
            }
          }
        }

        let totpSecret = "";
        const sectionLines: string[] = [];
        const apiPairs: Array<{ key: string; value: string }> = [];

        if (Array.isArray(details.sections)) {
          for (const section of details.sections) {
            if (!isRecord(section) || !Array.isArray(section.fields)) continue;
            const sectionTitle = asString(section.title).trim();
            for (const field of section.fields) {
              if (!isRecord(field)) continue;
              const label =
                asString(field.title).trim() || asString(field.id).trim() || "Field";
              const formatted = format1puxFieldValue(field.value);
              if (formatted.kind === "empty") continue;

              if (formatted.kind === "totp" && !totpSecret) {
                totpSecret = formatted.text;
              } else {
                const prefix = sectionTitle ? `[${sectionTitle}] ` : "";
                sectionLines.push(`${prefix}${label}: ${formatted.text}`);
                apiPairs.push({
                  key: label,
                  value: formatted.text,
                });
              }
            }
          }
        }

        let notes = asString(details.notesPlain);
        notes = appendNotes(notes, extraUrlsNote);
        notes = appendNotes(notes, extraLoginLines.join("\n"));

        if (category === "003") {
          const content = appendNotes(notes, sectionLines.join("\n"));
          items.push(makeNote(title, content, { tags, favorite }));
          continue;
        }

        if (category === "112") {
          const pairs = [...apiPairs];
          if (username) {
            pairs.unshift({ key: "USERNAME", value: username });
          }
          if (password) {
            pairs.unshift({ key: "CREDENTIAL", value: password });
          }
          if (pairs.length > 0) {
            items.push(
              makeApiSecret({
                title,
                service: rawTitle || titleFromUrl(url),
                pairs,
                notes,
                tags,
                favorite,
              }),
            );
            continue;
          }
        }

        if (
          category === "001" ||
          category === "005" ||
          (!category && (username || password || url || totpSecret))
        ) {
          notes = appendNotes(notes, sectionLines.join("\n"));
          items.push(
            makeLogin({
              title,
              username,
              password,
              url,
              totpSecret,
              notes,
              tags,
              favorite,
            }),
          );
          continue;
        }

        const fullNote = appendNotes(notes, sectionLines.join("\n"));
        const categoryLabel = ONEPASSWORD_CATEGORIES[category] || "1Password";
        warnings.push(`"${title}" (${categoryLabel}) diimpor sebagai Secure Note.`);
        items.push(makeNote(title, fullNote, { tags, favorite }));
      }
    }
  }

  return {
    headers: ["accounts[].vaults[].items[] (export.data)"],
    mapping: ONEPASSWORD_1PUX_MAPPING,
    items,
    skipped,
    warnings,
  };
}

export async function parseOnePassword1pux(
  bytes: Uint8Array,
): Promise<ImportPreview> {
  let entry: Uint8Array | null;
  try {
    entry = await readZipEntry(bytes, "export.data");
  } catch (caught) {
    if (caught instanceof ZipFormatError) {
      throw new ImportError(caught.message);
    }
    throw new ImportError("File ZIP .1pux tidak valid atau rusak.");
  }

  if (!entry) {
    throw new ImportError("File export.data tidak ditemukan dalam arsip .1pux.");
  }

  const text = new TextDecoder("utf-8", { fatal: false }).decode(entry);
  if (!text.trim()) {
    throw new ImportError("File kosong.");
  }

  const body = parseOnePassword1puxData(text);
  if (body.items.length === 0) {
    throw new ImportError(
      "Tidak ada item yang dapat diimpor. Periksa format kolom file.",
    );
  }

  return {
    source: "onepassword",
    label: IMPORT_SOURCE_LABEL.onepassword,
    format: "1pux",
    headers: body.headers,
    mapping: body.mapping,
    items: body.items,
    skipped: body.skipped,
    warnings: body.warnings,
  };
}

const BROWSER_MAPPING: ColumnMapping[] = [
  { sourceColumn: "name / url", targetField: "title" },
  { sourceColumn: "url", targetField: "url" },
  { sourceColumn: "username", targetField: "username" },
  { sourceColumn: "password", targetField: "password" },
  { sourceColumn: "note", targetField: "notes" },
];

function parseBrowserCsv(table: CsvTable): ParsedBody {
  const items: VaultItem[] = [];
  let skipped = 0;

  for (const record of table.records) {
    const url = pick(record, "url");
    const username = pick(record, "username");
    const password = pick(record, "password");
    const notes = pick(record, "note", "notes");
    const explicitTitle = pick(record, "name", "title");
    const realm = pick(record, "httprealm");
    const title =
      explicitTitle || titleFromUrl(url) || realm || "Login";

    if (!url && !username && !password) {
      skipped += 1;
      continue;
    }

    items.push(
      makeLogin({
        title,
        username,
        password,
        url,
        notes,
      }),
    );
  }

  return {
    headers: table.headers,
    mapping: BROWSER_MAPPING,
    items,
    skipped,
    warnings: [],
  };
}

const AZVAULT_CSV_MAPPING: ColumnMapping[] = [
  { sourceColumn: "type", targetField: "item type" },
  { sourceColumn: "title", targetField: "title" },
  { sourceColumn: "url", targetField: "url" },
  { sourceColumn: "username", targetField: "username" },
  { sourceColumn: "password", targetField: "password" },
  { sourceColumn: "totp", targetField: "totpSecret" },
  { sourceColumn: "service", targetField: "service" },
  { sourceColumn: "environment", targetField: "environment" },
  { sourceColumn: "pairs", targetField: "pairs" },
  { sourceColumn: "notes", targetField: "notes" },
  { sourceColumn: "content", targetField: "content" },
  { sourceColumn: "tags", targetField: "tags" },
  { sourceColumn: "favorite", targetField: "favorite" },
];

function parsePairs(value: string): Array<{ key: string; value: string }> {
  if (!value.trim()) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isRecord)
      .map((pair) => ({
        key: asString(pair.key),
        value: asString(pair.value),
      }))
      .filter((pair) => pair.key.length > 0 || pair.value.length > 0);
  } catch {
    return [];
  }
}

function applyTimestamps(item: VaultItem, record: Record<string, string>) {
  const createdAt = pick(record, "createdat");
  const updatedAt = pick(record, "updatedat");
  if (createdAt) item.createdAt = createdAt;
  if (updatedAt) item.updatedAt = updatedAt;
  return item;
}

function parseAzVaultCsv(table: CsvTable): ParsedBody {
  const items: VaultItem[] = [];
  let skipped = 0;

  for (const record of table.records) {
    const type = pick(record, "type").trim().toLowerCase();
    const title = pick(record, "title", "name") || "Tanpa judul";
    const tags = splitTags(pick(record, "tags"));
    const favorite = isTruthy(pick(record, "favorite"));

    if (type === "api_secret") {
      items.push(
        applyTimestamps(
          makeApiSecret({
            title,
            service: pick(record, "service"),
            environment: environmentValue(pick(record, "environment")),
            pairs: parsePairs(pick(record, "pairs")),
            notes: pick(record, "notes"),
            tags,
            favorite,
          }),
          record,
        ),
      );
      continue;
    }
    if (type === "secure_note") {
      items.push(
        applyTimestamps(
          makeNote(title, pick(record, "content", "notes"), {
            tags,
            favorite,
          }),
          record,
        ),
      );
      continue;
    }
    if (type === "login") {
      items.push(
        applyTimestamps(
          makeLogin({
            title,
            username: pick(record, "username"),
            password: pick(record, "password"),
            url: pick(record, "url"),
            totpSecret: pick(record, "totp"),
            notes: pick(record, "notes"),
            tags,
            favorite,
          }),
          record,
        ),
      );
      continue;
    }

    skipped += 1;
  }

  return {
    headers: table.headers,
    mapping: AZVAULT_CSV_MAPPING,
    items,
    skipped,
    warnings: [],
  };
}

function parseAzVaultJson(text: string): ParsedBody {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripBom(text));
  } catch {
    throw new ImportError("File JSON AzVault tidak dapat di-parse.");
  }
  if (!isRecord(parsed) || !Array.isArray(parsed.items)) {
    throw new ImportError("Struktur JSON AzVault tidak dikenali.");
  }

  const items: VaultItem[] = [];
  let skipped = 0;

  for (const raw of parsed.items) {
    if (!isRecord(raw)) {
      skipped += 1;
      continue;
    }
    const type = raw.type;
    const title = asString(raw.title) || "Tanpa judul";
    const tags = Array.isArray(raw.tags)
      ? raw.tags.filter((tag): tag is string => typeof tag === "string")
      : [];
    const favorite = raw.favorite === true;

    if (type === "login") {
      items.push(
        makeLogin({
          title,
          username: asString(raw.username),
          password: asString(raw.password),
          url: asString(raw.url),
          totpSecret: asString(raw.totpSecret),
          notes: asString(raw.notes),
          tags,
          favorite,
        }),
      );
      continue;
    }
    if (type === "api_secret") {
      const pairs = Array.isArray(raw.pairs)
        ? raw.pairs
            .filter(isRecord)
            .map((pair) => ({
              key: asString(pair.key),
              value: asString(pair.value),
            }))
        : [];
      items.push(
        makeApiSecret({
          title,
          service: asString(raw.service),
          environment: environmentValue(asString(raw.environment)),
          pairs,
          notes: asString(raw.notes),
          tags,
          favorite,
        }),
      );
      continue;
    }
    if (type === "secure_note") {
      items.push(
        makeNote(title, asString(raw.content), {
          tags,
          favorite,
        }),
      );
      continue;
    }

    skipped += 1;
  }

  return {
    headers: ["type", "title", "tags", "favorite", "items"],
    mapping: AZVAULT_CSV_MAPPING,
    items,
    skipped,
    warnings: [],
  };
}

function fileFormat(text: string): ImportFileFormat {
  const trimmed = stripBom(text).trimStart();
  return trimmed.startsWith("{") || trimmed.startsWith("[") ? "json" : "csv";
}

function detectJsonSource(text: string): ImportSource {
  try {
    const parsed: unknown = JSON.parse(stripBom(text));
    if (isRecord(parsed) && parsed.generator === "AzVault") return "azvault";
  } catch {
    /* fall through to Bitwarden, whose parser reports the error */
  }
  return "bitwarden";
}

export function detectImportSource(
  text: string,
  fileName?: string,
): { source: ImportSource; format: ImportFileFormat } {
  const format = fileFormat(text);
  if (format === "json") {
    return { source: detectJsonSource(text), format };
  }

  const rows = parseCsv(text);
  const headers = (rows[0] ?? []).map(canonicalHeader);
  const has = (...names: string[]) =>
    names.every((name) => headers.includes(canonicalHeader(name)));

  if (headers.includes("pairs") || has("type", "service", "environment")) {
    return { source: "azvault", format };
  }
  if (
    headers.includes("httprealm") ||
    headers.includes("formactionorigin") ||
    headers.includes("guid")
  ) {
    return { source: "firefox", format };
  }
  if (
    headers.includes("loginuri") ||
    headers.includes("loginusername") ||
    headers.includes("loginpassword")
  ) {
    return { source: "bitwarden", format };
  }
  if (headers.includes("otpauth") || has("title", "url", "username", "password")) {
    return { source: "onepassword", format };
  }
  if (has("name", "url", "username", "password")) {
    return { source: "chrome", format };
  }

  const lowerName = (fileName ?? "").toLowerCase();
  if (lowerName.includes("bitwarden")) return { source: "bitwarden", format };
  if (lowerName.includes("1password") || lowerName.includes("onepassword")) {
    return { source: "onepassword", format };
  }
  if (lowerName.includes("firefox")) return { source: "firefox", format };
  if (
    lowerName.includes("chrome") ||
    lowerName.includes("edge") ||
    lowerName.includes("passwords")
  ) {
    return { source: "chrome", format };
  }

  throw new ImportError(
    "Format file tidak dikenali. Pilih sumber import secara manual.",
  );
}

export function parseImport(
  text: string,
  options: { source?: ImportSource; fileName?: string } = {},
): ImportPreview {
  if (!text.trim()) throw new ImportError("File kosong.");

  const format = fileFormat(text);
  const source =
    options.source ?? detectImportSource(text, options.fileName).source;

  let body: ParsedBody;

  if (format === "json") {
    if (source === "azvault") {
      body = parseAzVaultJson(text);
    } else if (source === "bitwarden") {
      body = parseBitwardenJson(text);
    } else {
      throw new ImportError(
        `${IMPORT_SOURCE_LABEL[source]} hanya mendukung file CSV.`,
      );
    }
  } else {
    const table = parseCsvTable(text);
    if (table.headers.length === 0 || table.keys.every((key) => !key)) {
      throw new ImportError("CSV tidak memiliki baris header yang valid.");
    }
    if (source === "bitwarden") {
      body = parseBitwardenCsv(table);
    } else if (source === "onepassword") {
      body = parseOnePasswordCsv(table);
    } else if (source === "chrome" || source === "firefox") {
      body = parseBrowserCsv(table);
    } else if (source === "azvault") {
      body = parseAzVaultCsv(table);
    } else {
      throw new ImportError("Sumber import tidak didukung.");
    }
  }

  if (body.items.length === 0) {
    throw new ImportError(
      "Tidak ada item yang dapat diimpor. Periksa format kolom file.",
    );
  }

  return {
    source,
    label: IMPORT_SOURCE_LABEL[source],
    format,
    headers: body.headers,
    mapping: body.mapping,
    items: body.items,
    skipped: body.skipped,
    warnings: body.warnings,
  };
}

export async function parseImportFile(
  input: Uint8Array | string,
  options: { source?: ImportSource; fileName?: string } = {},
): Promise<ImportPreview> {
  if (typeof input === "string") {
    return parseImport(input, options);
  }
  if (input.byteLength === 0) {
    throw new ImportError("File kosong.");
  }

  const is1puxName = (options.fileName ?? "").toLowerCase().endsWith(".1pux");
  if (isZipBytes(input) || is1puxName) {
    if (options.source && options.source !== "onepassword") {
      throw new ImportError(
        "Sumber yang dipilih tidak mendukung format .1pux (pilih 1Password).",
      );
    }
    return parseOnePassword1pux(input);
  }

  const text = new TextDecoder("utf-8", { fatal: false }).decode(input);
  return parseImport(text, options);
}