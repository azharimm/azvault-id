import type { VaultItem, VaultPayload } from "../crypto/types";
import { toCsv } from "./csv";

/**
 * Plaintext export helpers.
 *
 * These functions deliberately produce readable secrets, so the UI must always
 * gate them behind an explicit security confirmation. The encrypted `.vault`
 * backup path lives in the vault provider and never goes through this module.
 */

export type PlaintextFormat = "json" | "csv";

export const PLAINTEXT_EXPORT_WARNING =
  "File JSON/CSV ini berisi semua password dan kode 2FA tanpa enkripsi. " +
  "Siapa pun yang membukanya bisa membaca seluruh isi vault. " +
  "Simpan hanya sebentar, lalu hapus permanen setelah selesai.";

export type PlaintextJsonDocument = {
  generator: "AzVault";
  formatVersion: 1;
  exportedAt: string;
  vault: {
    name: string;
    schemaVersion: number;
  };
  items: VaultItem[];
};

export function plaintextExportJson(
  payload: VaultPayload,
  exportedAt: Date = new Date(),
): string {
  const document: PlaintextJsonDocument = {
    generator: "AzVault",
    formatVersion: 1,
    exportedAt: exportedAt.toISOString(),
    vault: {
      name: payload.vaultMeta.name,
      schemaVersion: payload.schemaVersion,
    },
    items: payload.items,
  };
  return `${JSON.stringify(document, null, 2)}\n`;
}

export const PLAINTEXT_CSV_HEADERS = [
  "type",
  "title",
  "url",
  "username",
  "password",
  "totp",
  "service",
  "environment",
  "pairs",
  "notes",
  "content",
  "tags",
  "favorite",
  "createdAt",
  "updatedAt",
] as const;

type CsvHeader = (typeof PLAINTEXT_CSV_HEADERS)[number];

function csvFields(item: VaultItem): Record<CsvHeader, string> {
  const common: Record<CsvHeader, string> = {
    type: item.type,
    title: item.title,
    url: "",
    username: "",
    password: "",
    totp: "",
    service: "",
    environment: "",
    pairs: "",
    notes: "",
    content: "",
    tags: item.tags.join("|"),
    favorite: item.favorite ? "true" : "false",
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };

  if (item.type === "login") {
    return {
      ...common,
      url: item.url ?? "",
      username: item.username ?? "",
      password: item.password,
      totp: item.totpSecret ?? "",
      notes: item.notes ?? "",
    };
  }
  if (item.type === "api_secret") {
    return {
      ...common,
      service: item.service ?? "",
      environment: item.environment ?? "",
      pairs: JSON.stringify(item.pairs),
      notes: item.notes ?? "",
    };
  }
  return {
    ...common,
    content: item.content,
  };
}

export function plaintextExportCsv(items: VaultItem[]): string {
  const rows: string[][] = [[...PLAINTEXT_CSV_HEADERS]];
  for (const item of items) {
    const fields = csvFields(item);
    rows.push(PLAINTEXT_CSV_HEADERS.map((header) => fields[header]));
  }
  return toCsv(rows);
}

/** Strips the `.vault` suffix so exports can reuse the vault name. */
export function exportBaseName(fileName: string | null): string {
  const raw = (fileName ?? "azvault").replace(/\.vault$/i, "").trim();
  return raw || "azvault";
}

export function plaintextExportFileName(
  fileName: string | null,
  format: PlaintextFormat,
): string {
  return `${exportBaseName(fileName)}.${format}`;
}