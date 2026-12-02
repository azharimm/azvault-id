/**
 * Sync-conflict detection for the BYOS (Bring Your Own Storage) model.
 *
 * A `.vault` file may live in Syncthing / Google Drive / iCloud and be changed
 * by another device while this tab still holds an older copy in memory. Before
 * every write we compare a SHA-256 snapshot of the bytes we last loaded or
 * saved against the bytes currently on disk. If the hash changed we refuse to
 * overwrite and let the user decide.
 *
 * All hashing uses WebCrypto (available in browsers and Bun), stays on-device,
 * and never inspects decrypted content.
 */

export type DiskSnapshot = {
  /** Lowercase hex SHA-256 of the exact file bytes. */
  hash: string;
  /** File mtime in epoch milliseconds (informational). */
  lastModified: number;
  size: number;
};

export type SyncConflict = {
  reason: "hash" | "deleted";
  baseline: DiskSnapshot;
  current: DiskSnapshot | null;
};

export type SyncConflictState =
  | { status: "none" }
  | { status: "conflict"; conflict: SyncConflict };

export type SaveDecision =
  | { kind: "write" }
  | { kind: "conflict"; conflict: SyncConflict };

export type ConflictResolution = "reload" | "copy";

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    bytes as unknown as BufferSource,
  );
  const view = new Uint8Array(digest);
  let hex = "";
  for (const byte of view) {
    hex += byte.toString(16).padStart(2, "0");
  }
  return hex;
}

export async function createDiskSnapshot(
  bytes: Uint8Array,
  lastModified: number,
): Promise<DiskSnapshot> {
  return {
    hash: await sha256Hex(bytes),
    lastModified: Number.isFinite(lastModified) ? lastModified : 0,
    size: bytes.length,
  };
}

export function shortHash(hash: string): string {
  if (hash.length <= 16) return hash;
  return `${hash.slice(0, 8)}…${hash.slice(-4)}`;
}

export function formatSnapshotTime(
  lastModified: number,
  locale = "id-ID",
  unknownLabel = "tidak diketahui",
): string {
  if (!lastModified) return unknownLabel;
  return new Date(lastModified).toLocaleString(locale);
}

/**
 * Compares the snapshot captured at load/save time with the file right now.
 * - No baseline (fresh/never-persisted vault) → nothing to compare.
 * - Baseline exists but the file disappeared → treat as a conflict, never
 *   silently recreate/overwrite a file another device may have moved.
 * - Hash differs → conflict.
 * - Hash is identical but mtime moved (e.g. `touch`) → not a conflict, since
 *   the bytes are provably the same.
 */
export function detectSyncConflict(
  baseline: DiskSnapshot | null,
  current: DiskSnapshot | null,
): SyncConflictState {
  if (!baseline) return { status: "none" };

  if (!current) {
    return {
      status: "conflict",
      conflict: { reason: "deleted", baseline, current: null },
    };
  }

  if (current.hash !== baseline.hash) {
    return {
      status: "conflict",
      conflict: { reason: "hash", baseline, current },
    };
  }

  return { status: "none" };
}

/** Gate used immediately before writing the main `.vault` file. */
export function decideSave(
  baseline: DiskSnapshot | null,
  current: DiskSnapshot | null,
): SaveDecision {
  const state = detectSyncConflict(baseline, current);
  if (state.status === "conflict") {
    return { kind: "conflict", conflict: state.conflict };
  }
  return { kind: "write" };
}

/**
 * `pribadi.vault` → `pribadi.conflict.vault`.
 * Idempotent for names that already carry the suffix.
 */
export function conflictCopyName(fileName: string): string {
  const withoutExtension = fileName.replace(/\.vault$/i, "").trim();
  const base = (withoutExtension || "azvault").replace(/\.conflict$/i, "");
  return `${base}.conflict.vault`;
}