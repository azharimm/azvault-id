import { deleteRecord, getRecord, putRecord } from "./idb";

/** File System Access API adapter (Chromium) with handle persistence in IDB. */

const HANDLE_KEY = "current-vault-handle";

export type FsWritable = {
  write(data: Uint8Array | Blob | string): Promise<void>;
  close(): Promise<void>;
  abort(): Promise<void>;
};

export type FsHandle = {
  name: string;
  getFile(): Promise<File>;
  createWritable(options?: { keepExistingData?: boolean }): Promise<FsWritable>;
  queryPermission?(descriptor?: { mode?: "read" | "readwrite" }): Promise<PermissionState>;
  requestPermission?(descriptor?: { mode?: "read" | "readwrite" }): Promise<PermissionState>;
};

type PickerWindow = {
  showOpenFilePicker?: (options?: {
    multiple?: boolean;
    excludeAcceptAllOption?: boolean;
    types?: Array<{ description?: string; accept: Record<string, string[]> }>;
  }) => Promise<FsHandle[]>;
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    types?: Array<{ description?: string; accept: Record<string, string[]> }>;
  }) => Promise<FsHandle>;
};

const VAULT_TYPES = [
  {
    description: "AzVault vault",
    accept: { "application/json": [".vault"] },
  },
];

function pickerWindow(): PickerWindow {
  if (typeof window === "undefined") return {};
  return window as unknown as PickerWindow;
}

function isAbort(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { name?: string }).name === "AbortError"
  );
}

function isMobileEnvironment(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & {
    userAgentData?: { mobile?: boolean };
  };
  if (nav.userAgentData?.mobile) return true;
  const ua = navigator.userAgent ?? "";
  return /Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry|IEMobile/i.test(ua);
}

export function supportsFileSystemAccess(): boolean {
  if (typeof window === "undefined") return false;
  if (window.isSecureContext === false) return false;
  try {
    if (window.self !== window.top) return false;
  } catch {
    return false;
  }
  if (isMobileEnvironment()) return false;
  const w = pickerWindow();
  return (
    typeof w.showOpenFilePicker === "function" &&
    typeof w.showSaveFilePicker === "function"
  );
}

export async function pickSaveHandle(
  suggestedName: string,
): Promise<FsHandle | null> {
  const w = pickerWindow();
  if (!w.showSaveFilePicker) return null;
  try {
    return await w.showSaveFilePicker({ suggestedName, types: VAULT_TYPES });
  } catch (error) {
    if (isAbort(error)) return null;
    throw error;
  }
}

export type OpenHandleResult =
  | { status: "picked"; handle: FsHandle }
  | { status: "cancelled" }
  | { status: "failed"; error: unknown };

export async function tryPickOpenHandle(): Promise<OpenHandleResult> {
  const w = pickerWindow();
  if (typeof w.showOpenFilePicker !== "function") {
    return { status: "failed", error: new Error("File System Access API tidak tersedia.") };
  }
  try {
    const handles = await w.showOpenFilePicker({
      multiple: false,
      excludeAcceptAllOption: false,
      types: VAULT_TYPES,
    });
    const handle = Array.isArray(handles) ? handles[0] : null;
    if (!handle) {
      return { status: "failed", error: new Error("Pemilih file tidak mengembalikan handle.") };
    }
    return { status: "picked", handle };
  } catch (error) {
    if (isAbort(error)) return { status: "cancelled" };
    return { status: "failed", error };
  }
}

export async function pickOpenHandle(): Promise<FsHandle | null> {
  const result = await tryPickOpenHandle();
  if (result.status === "picked") return result.handle;
  if (result.status === "cancelled") return null;
  if (
    typeof result.error === "object" &&
    result.error !== null &&
    (result.error as Error).message === "File System Access API tidak tersedia."
  ) {
    return null;
  }
  throw result.error;
}

export async function ensureHandlePermission(
  handle: FsHandle,
  mode: "read" | "readwrite",
): Promise<boolean> {
  const descriptor = { mode };
  try {
    if (handle.queryPermission) {
      const state = await handle.queryPermission(descriptor);
      if (state === "granted") return true;
    }
    if (handle.requestPermission) {
      const state = await handle.requestPermission(descriptor);
      return state === "granted";
    }
  } catch {
    return false;
  }
  return true;
}

/**
 * Query-only check used right before writing: it never itself triggers a
 * permission prompt, so a save stays silent once write access was granted at
 * unlock. Callers that need to (re)prompt should use `ensureHandlePermission`
 * from a user gesture instead.
 */
export async function hasWriteAccess(handle: FsHandle): Promise<boolean> {
  if (!handle.queryPermission) return true;
  try {
    return (await handle.queryPermission({ mode: "readwrite" })) === "granted";
  } catch {
    // Fall back to letting createWritable() decide.
    return true;
  }
}

export type ReadVaultFile = {
  bytes: Uint8Array;
  name: string;
  lastModified: number;
  size: number;
};

export async function readHandleFile(handle: FsHandle): Promise<ReadVaultFile> {
  const file = await handle.getFile();
  const buffer = await file.arrayBuffer();
  return {
    bytes: new Uint8Array(buffer),
    name: file.name || handle.name,
    lastModified: file.lastModified,
    size: file.size,
  };
}

/** Atomic-ish save: write to the temp stream, then close() commits it. */
export async function writeHandleFile(
  handle: FsHandle,
  bytes: Uint8Array,
): Promise<void> {
  const writable = await handle.createWritable();
  try {
    await writable.write(bytes);
    await writable.close();
  } catch (error) {
    await writable.abort().catch(() => undefined);
    throw error;
  }
}

export async function rememberHandle(handle: FsHandle): Promise<void> {
  try {
    await putRecord("handles", HANDLE_KEY, handle);
  } catch {
    /* handle persistence is a convenience, not required */
  }
}

export async function recallHandle(): Promise<FsHandle | null> {
  try {
    return await getRecord<FsHandle>("handles", HANDLE_KEY);
  } catch {
    return null;
  }
}

export async function forgetHandle(): Promise<void> {
  try {
    await deleteRecord("handles", HANDLE_KEY);
  } catch {
    /* ignore */
  }
}