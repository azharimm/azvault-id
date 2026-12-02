import {
  ensureHandlePermission,
  forgetHandle,
  pickOpenHandle,
  pickSaveHandle,
  readHandleFile,
  recallHandle,
  rememberHandle,
  supportsFileSystemAccess,
  tryPickOpenHandle,
  writeHandleFile,
  type FsHandle,
} from "./fs-access";
import { getRecord, putRecord } from "./idb";

export { supportsFileSystemAccess };

const FALLBACK_KEY = "last-vault";

export type SaveTarget =
  | { kind: "fs"; name: string; handle: FsHandle }
  | { kind: "fallback"; name: string };

export type SelectedVault = {
  mode: "fs" | "fallback";
  name: string;
  bytes: Uint8Array;
  handle?: FsHandle;
  lastModified?: number;
  /** True when the bytes came from a file/record we can re-read later. */
  persisted?: boolean;
};

export function targetFromHandle(handle: FsHandle): SaveTarget {
  return { kind: "fs", name: handle.name, handle };
}

/** Picks where a new vault will be written (save picker, or browser fallback). */
export async function chooseSaveTarget(
  suggestedName: string,
): Promise<SaveTarget | null> {
  if (supportsFileSystemAccess()) {
    const handle = await pickSaveHandle(suggestedName);
    if (!handle) return null;
    return { kind: "fs", name: handle.name, handle };
  }
  return { kind: "fallback", name: suggestedName };
}

export type OpenVaultPickResult =
  | { status: "picked"; vault: SelectedVault }
  | { status: "cancelled" }
  | { status: "fallback"; reason?: string };

/**
 * Attempts to open an existing `.vault` via the File System Access API.
 * Distinguishes user cancellation from unsupported/broken pickers so callers
 * can fall back to the standard `<input type="file">` picker automatically.
 */
export async function tryChooseExistingVault(): Promise<OpenVaultPickResult> {
  if (!supportsFileSystemAccess()) {
    return { status: "fallback" };
  }

  const pick = await tryPickOpenHandle();
  if (pick.status === "cancelled") {
    return { status: "cancelled" };
  }
  if (pick.status === "failed") {
    return {
      status: "fallback",
      reason:
        pick.error instanceof Error ? pick.error.message : "Pemilih file sistem gagal.",
    };
  }

  try {
    if (!(await ensureHandlePermission(pick.handle, "read"))) {
      return { status: "fallback", reason: "Izin baca file ditolak." };
    }
    const { bytes, name, lastModified } = await readHandleFile(pick.handle);
    return {
      status: "picked",
      vault: {
        mode: "fs",
        name,
        bytes,
        handle: pick.handle,
        lastModified,
        persisted: true,
      },
    };
  } catch (error) {
    return {
      status: "fallback",
      reason: error instanceof Error ? error.message : "Gagal membaca handle file.",
    };
  }
}

/** Opens an existing `.vault` via the File System Access API, if available. */
export async function chooseExistingVault(): Promise<SelectedVault | null> {
  if (!supportsFileSystemAccess()) return null;

  const handle = await pickOpenHandle();
  if (!handle) return null;
  if (!(await ensureHandlePermission(handle, "read"))) {
    throw new Error("Izin baca file ditolak.");
  }

  const { bytes, name, lastModified } = await readHandleFile(handle);
  return { mode: "fs", name, bytes, handle, lastModified, persisted: true };
}

/** Fallback for browsers without the File System Access API. */
export async function readUploadedFile(file: File): Promise<SelectedVault> {
  const buffer = await file.arrayBuffer();
  return {
    mode: "fallback",
    name: file.name,
    bytes: new Uint8Array(buffer),
    lastModified: file.lastModified,
    persisted: false,
  };
}

export type ReopenRememberedResult =
  | { status: "opened"; vault: SelectedVault }
  | { status: "missing" }
  | { status: "denied" };

/** Returns the remembered File System Access filename without prompting permission. */
export async function getRememberedVaultName(): Promise<string | null> {
  if (!supportsFileSystemAccess()) return null;
  const handle = await recallHandle();
  return handle?.name ?? null;
}

/** Clears the remembered File System Access handle from IndexedDB. */
export async function forgetRememberedVault(): Promise<void> {
  await forgetHandle();
}

/** Re-opens the last granted handle with explicit status for missing/denied cases. */
export async function tryReopenRememberedVault(): Promise<ReopenRememberedResult> {
  const handle = await recallHandle();
  if (!handle) return { status: "missing" };
  if (!(await ensureHandlePermission(handle, "read"))) {
    return { status: "denied" };
  }
  const { bytes, name, lastModified } = await readHandleFile(handle);
  return {
    status: "opened",
    vault: { mode: "fs", name, bytes, handle, lastModified, persisted: true },
  };
}

/** Re-opens the last granted handle (re-requesting permission on click). */
export async function reopenRememberedVault(): Promise<SelectedVault | null> {
  const result = await tryReopenRememberedVault();
  return result.status === "opened" ? result.vault : null;
}

/** Persists encrypted bytes to the chosen target. */
export async function persistVault(
  target: SaveTarget,
  bytes: Uint8Array,
  options: { remember?: boolean } = {},
): Promise<void> {
  if (target.kind === "fs") {
    if (!(await ensureHandlePermission(target.handle, "readwrite"))) {
      throw new Error("Izin tulis file ditolak.");
    }
    await writeHandleFile(target.handle, bytes);
    if (options.remember !== false) {
      await rememberHandle(target.handle);
    }
    return;
  }

  await putRecord("files", FALLBACK_KEY, {
    name: target.name,
    bytes,
    updatedAt: Date.now(),
  });
  downloadVaultBytes(target.name, bytes);
}

export function downloadVaultBytes(name: string, bytes: Uint8Array): void {
  if (typeof document === "undefined") return;
  const fileName = name.endsWith(".vault") ? name : `${name}.vault`;
  const blob = new Blob([bytes as BlobPart], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

/** Triggers a user-initiated plaintext download (JSON/CSV export). */
export function downloadTextFile(
  name: string,
  text: string,
  mime = "text/plain;charset=utf-8",
): void {
  if (typeof document === "undefined") return;
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

export async function loadFallbackVault(): Promise<SelectedVault | null> {
  try {
    const record = await getRecord<{
      name: string;
      bytes: Uint8Array;
      updatedAt: number;
    }>("files", FALLBACK_KEY);
    if (!record) return null;
    return {
      mode: "fallback",
      name: record.name,
      bytes: new Uint8Array(record.bytes),
      lastModified: record.updatedAt,
      persisted: true,
    };
  } catch {
    return null;
  }
}