import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { randomBytes, utf8Encode, zeroize } from "@/lib/crypto/bytes";
import {
  createVault as createVaultDocument,
  decryptPayloadWithKey,
  encryptPayload,
  openVault,
  serializeVaultBytes,
} from "@/lib/crypto/vault-codec";
import {
  createEmptyPayload,
  type KdfParams,
  type VaultItem,
  type VaultPayload,
} from "@/lib/crypto/types";
import {
  exportBaseName,
  plaintextExportCsv,
  plaintextExportJson,
  type PlaintextFormat,
} from "@/lib/import-export/exporters";
import {
  ensureHandlePermission,
  hasWriteAccess,
  rememberHandle,
  type FsHandle,
} from "@/lib/storage/fs-access";
import {
  conflictCopyName,
  createDiskSnapshot,
  decideSave,
  detectSyncConflict,
  type DiskSnapshot,
  type SyncConflict,
} from "@/lib/storage/conflict";
import {
  chooseSaveTarget,
  downloadTextFile,
  downloadVaultBytes,
  loadFallbackVault,
  persistVault,
  targetFromHandle,
  type SaveTarget,
  type SelectedVault,
} from "@/lib/storage/vault-storage";
import { normalizeItem } from "@/lib/vault/items";

const AUTO_LOCK_KEY = "azvault-autolock-minutes";
export const DEFAULT_AUTO_LOCK_MINUTES = 5;
export const MIN_AUTO_LOCK_MINUTES = 1;
export const MAX_AUTO_LOCK_MINUTES = 30;

export const MIN_QUICK_PIN_DIGITS = 4;
export const MAX_QUICK_PIN_DIGITS = 8;
const PIN_PBKDF2_ITERATIONS = 100_000;

export type VaultStatus = "locked" | "unlocked";
export type StorageMode = "fs" | "fallback";
export type WritePermission = "granted" | "denied" | null;

type CreateVaultInput = {
  fileName: string;
  masterPassword: string;
  target: SaveTarget;
};

type UnlockVaultInput = {
  masterPassword: string;
  source: SelectedVault;
};

type VaultContextValue = {
  status: VaultStatus;
  payload: VaultPayload | null;
  fileName: string | null;
  storageMode: StorageMode | null;
  kdf: KdfParams | null;
  busy: boolean;
  dirty: boolean;
  autoLockMinutes: number;
  secondsUntilLock: number;
  setAutoLockMinutes: (minutes: number) => void;
  createNewVault: (input: CreateVaultInput) => Promise<void>;
  unlockVault: (input: UnlockVaultInput) => Promise<void>;
  lockVault: () => void;
  saveVault: () => Promise<void>;
  /**
   * Write permission for the currently open file handle: `null` when there is
   * no handle (upload/download mode) or nothing is open yet.
   */
  writePermission: WritePermission;
  /** Re-asks for file write access; call from a user gesture. */
  requestWriteAccess: () => Promise<boolean>;
  downloadCurrentVault: () => Promise<void>;
  addItem: (item: VaultItem) => void;
  updateItem: (item: VaultItem) => void;
  deleteItem: (id: string) => void;
  toggleFavorite: (id: string) => void;
  /** Appends parsed items from the import wizard and marks the vault dirty. */
  importItems: (items: VaultItem[]) => number;
  /** User-initiated plaintext export; caller must obtain explicit consent. */
  exportPlaintext: (format: PlaintextFormat) => Promise<void>;
  diskSnapshot: DiskSnapshot | null;
  syncConflict: SyncConflict | null;
  syncConflictError: string | null;
  checkForSyncConflict: () => Promise<boolean>;
  resolveSyncConflict: (action: "reload" | "copy") => Promise<void>;
  clearSyncConflict: () => void;
  /** Session quick-unlock state (in-memory only; never persisted). */
  quickUnlockActive: boolean;
  pinLocked: boolean;
  enableQuickUnlock: (pin: string) => Promise<void>;
  disableQuickUnlock: () => void;
  unlockWithPin: (pin: string) => Promise<boolean>;
};

const VaultContext = createContext<VaultContextValue | null>(null);

async function derivePinHash(
  pin: string,
  salt: Uint8Array,
): Promise<Uint8Array> {
  const baseKey = await crypto.subtle.importKey(
    "raw",
    utf8Encode(pin) as BufferSource,
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: salt as BufferSource,
      iterations: PIN_PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    baseKey,
    256,
  );
  return new Uint8Array(bits);
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) {
    diff |= a[index] ^ b[index];
  }
  return diff === 0;
}

function clampMinutes(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_AUTO_LOCK_MINUTES;
  return Math.min(
    MAX_AUTO_LOCK_MINUTES,
    Math.max(MIN_AUTO_LOCK_MINUTES, Math.round(value)),
  );
}

function loadAutoLockMinutes(): number {
  try {
    const raw = localStorage.getItem(AUTO_LOCK_KEY);
    if (!raw) return DEFAULT_AUTO_LOCK_MINUTES;
    return clampMinutes(Number(raw));
  } catch {
    return DEFAULT_AUTO_LOCK_MINUTES;
  }
}

export function VaultProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<VaultStatus>("locked");
  const [payload, setPayload] = useState<VaultPayload | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [storageMode, setStorageMode] = useState<StorageMode | null>(null);
  const [kdf, setKdf] = useState<KdfParams | null>(null);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [autoLockMinutes, setAutoLockMinutesState] = useState<number>(() =>
    loadAutoLockMinutes(),
  );
  const [secondsUntilLock, setSecondsUntilLock] = useState(0);
  const [quickUnlockActive, setQuickUnlockActive] = useState(false);
  const [pinLocked, setPinLocked] = useState(false);
  const [diskSnapshot, setDiskSnapshot] = useState<DiskSnapshot | null>(null);
  const [writePermission, setWritePermission] = useState<WritePermission>(null);
  const [syncConflict, setSyncConflict] = useState<SyncConflict | null>(null);
  const [syncConflictError, setSyncConflictError] = useState<string | null>(
    null,
  );

  // Secrets live only in refs so React never renders or serialises them.
  const keyRef = useRef<Uint8Array | null>(null);
  const handleRef = useRef<FsHandle | null>(null);
  const kdfRef = useRef<KdfParams | null>(null);
  const payloadRef = useRef<VaultPayload | null>(null);
  const fileNameRef = useRef<string | null>(null);
  const lastActivityRef = useRef(Date.now());
  const statusRef = useRef<VaultStatus>("locked");
  const autoLockRef = useRef(autoLockMinutes);
  const pinHashRef = useRef<Uint8Array | null>(null);
  const pinSaltRef = useRef<Uint8Array | null>(null);
  const quickUnlockRef = useRef(false);
  const snapshotRef = useRef<DiskSnapshot | null>(null);
  const conflictRef = useRef<SyncConflict | null>(null);
  const persistedRef = useRef(false);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    autoLockRef.current = autoLockMinutes;
    try {
      localStorage.setItem(AUTO_LOCK_KEY, String(autoLockMinutes));
    } catch {
      /* settings persistence is best-effort */
    }
  }, [autoLockMinutes]);

  const setAutoLockMinutes = useCallback((minutes: number) => {
    setAutoLockMinutesState(clampMinutes(minutes));
  }, []);

  const setSnapshot = useCallback((snapshot: DiskSnapshot | null) => {
    snapshotRef.current = snapshot;
    setDiskSnapshot(snapshot);
  }, []);

  const clearConflict = useCallback(() => {
    conflictRef.current = null;
    setSyncConflict(null);
    setSyncConflictError(null);
  }, []);

  /**
   * Reads the vault file currently on disk / in IndexedDB. `comparable` is
   * false for one-off uploads that are not backed by a re-readable location, so
   * the conflict guard never blocks their first explicit save.
   */
  const readCurrentDisk = useCallback(async (): Promise<{
    comparable: boolean;
    bytes: Uint8Array | null;
    snapshot: DiskSnapshot | null;
  }> => {
    if (handleRef.current) {
      const file = await handleRef.current.getFile();
      const bytes = new Uint8Array(await file.arrayBuffer());
      return {
        comparable: true,
        bytes,
        snapshot: await createDiskSnapshot(bytes, file.lastModified),
      };
    }
    if (!persistedRef.current) {
      return { comparable: false, bytes: null, snapshot: null };
    }
    const record = await loadFallbackVault();
    if (!record) {
      return { comparable: true, bytes: null, snapshot: null };
    }
    const bytes = new Uint8Array(record.bytes);
    return {
      comparable: true,
      bytes,
      snapshot: await createDiskSnapshot(
        bytes,
        record.lastModified ?? Date.now(),
      ),
    };
  }, []);

  const clearQuickUnlock = useCallback(() => {
    zeroize(pinHashRef.current ?? undefined, pinSaltRef.current ?? undefined);
    pinHashRef.current = null;
    pinSaltRef.current = null;
    quickUnlockRef.current = false;
    setQuickUnlockActive(false);
    setPinLocked(false);
  }, []);

  const lockVault = useCallback(() => {
    zeroize(keyRef.current);
    keyRef.current = null;
    kdfRef.current = null;
    payloadRef.current = null;
    setPayload(null);
    setKdf(null);
    setDirty(false);
    setStatus("locked");
    setSecondsUntilLock(0);
    clearQuickUnlock();
    setSnapshot(null);
    clearConflict();
    persistedRef.current = false;
    setWritePermission(null);
  }, [clearQuickUnlock, setSnapshot, clearConflict]);

  /** Auto-lock: keep the session key in memory but gate it behind the PIN. */
  const softLockVault = useCallback(() => {
    if (!keyRef.current || !payloadRef.current) {
      lockVault();
      return;
    }
    setPayload(null);
    setStatus("locked");
    setPinLocked(true);
    setSecondsUntilLock(0);
  }, [lockVault]);

  const enableQuickUnlock = useCallback(async (pin: string) => {
    if (!keyRef.current) throw new Error("Vault belum terbuka.");
    const digits = pin.trim();
    if (!/^\d+$/.test(digits)) {
      throw new Error("PIN hanya boleh angka.");
    }
    if (
      digits.length < MIN_QUICK_PIN_DIGITS ||
      digits.length > MAX_QUICK_PIN_DIGITS
    ) {
      throw new Error(
        `PIN harus ${MIN_QUICK_PIN_DIGITS}–${MAX_QUICK_PIN_DIGITS} digit.`,
      );
    }
    const salt = randomBytes(16);
    const hash = await derivePinHash(digits, salt);
    zeroize(pinHashRef.current ?? undefined, pinSaltRef.current ?? undefined);
    pinSaltRef.current = salt;
    pinHashRef.current = hash;
    quickUnlockRef.current = true;
    setQuickUnlockActive(true);
  }, []);

  const disableQuickUnlock = useCallback(() => {
    clearQuickUnlock();
  }, [clearQuickUnlock]);

  const unlockWithPin = useCallback(async (pin: string) => {
    const stored = pinHashRef.current;
    const salt = pinSaltRef.current;
    const retainedPayload = payloadRef.current;
    if (!stored || !salt || !retainedPayload) return false;
    const candidate = await derivePinHash(pin.trim(), salt);
    const matches = timingSafeEqual(candidate, stored);
    zeroize(candidate);
    if (!matches) return false;
    setPayload(retainedPayload);
    setStatus("unlocked");
    setPinLocked(false);
    lastActivityRef.current = Date.now();
    return true;
  }, []);

  const createNewVault = useCallback(
    async (input: CreateVaultInput) => {
      setBusy(true);
      let pendingKey: Uint8Array | null = null;
      try {
        const vaultName =
          input.fileName.replace(/\.vault$/i, "").trim() || "AzVault";
        const newPayload = createEmptyPayload(vaultName);
        const { file, key } = await createVaultDocument(
          newPayload,
          input.masterPassword,
        );
        pendingKey = key;

        const bytes = serializeVaultBytes(file);
        await persistVault(input.target, bytes);

        let snapshot = await createDiskSnapshot(bytes, Date.now());
        if (input.target.kind === "fs") {
          try {
            const onDisk = await input.target.handle.getFile();
            snapshot = await createDiskSnapshot(bytes, onDisk.lastModified);
          } catch {
            /* keep the freshly computed snapshot */
          }
        }

        zeroize(keyRef.current);
        keyRef.current = key;
        pendingKey = null;
        kdfRef.current = file.kdf;
        handleRef.current =
          input.target.kind === "fs" ? input.target.handle : null;
        payloadRef.current = newPayload;
        fileNameRef.current = input.target.name;
        persistedRef.current = true;

        setFileName(input.target.name);
        setStorageMode(input.target.kind);
        setWritePermission(input.target.kind === "fs" ? "granted" : null);
        setKdf(file.kdf);
        setPayload(newPayload);
        setDirty(false);
        setStatus("unlocked");
        lastActivityRef.current = Date.now();
        setSnapshot(snapshot);
        clearConflict();
      } catch (error) {
        zeroize(pendingKey);
        throw error;
      } finally {
        setBusy(false);
      }
    },
    [setSnapshot, clearConflict],
  );

  const unlockVault = useCallback(async (input: UnlockVaultInput) => {
    setBusy(true);
    try {
      // Ask for write permission here, while the "Buka Vault" click still
      // counts as a user gesture, so later saves write silently instead of
      // triggering the browser's write prompt at save time. Declining still
      // opens the vault read-only; the UI then offers retry / download.
      const handle = input.source.handle ?? null;
      if (handle && input.source.mode === "fs") {
        const granted = await ensureHandlePermission(handle, "readwrite");
        setWritePermission(granted ? "granted" : "denied");
      } else {
        setWritePermission(null);
      }

      const { payload: unlocked, file, key } = await openVault(
        input.source.bytes,
        input.masterPassword,
      );

      if (handle && input.source.mode === "fs") {
        void rememberHandle(handle);
      }

      zeroize(keyRef.current);
      keyRef.current = key;
      kdfRef.current = file.kdf;
      handleRef.current = input.source.handle ?? null;
      payloadRef.current = unlocked;
      fileNameRef.current = input.source.name;
      persistedRef.current =
        input.source.persisted ?? input.source.mode === "fs";

      const snapshot = await createDiskSnapshot(
        input.source.bytes,
        input.source.lastModified ?? Date.now(),
      );

      setFileName(input.source.name);
      setStorageMode(input.source.mode);
      setKdf(file.kdf);
      setPayload(unlocked);
      setDirty(false);
      setStatus("unlocked");
      lastActivityRef.current = Date.now();
      setSnapshot(snapshot);
      clearConflict();
    } finally {
      setBusy(false);
    }
  }, [setSnapshot, clearConflict]);

  const saveVault = useCallback(async () => {
    const key = keyRef.current;
    const currentKdf = kdfRef.current;
    const currentPayload = payloadRef.current;
    const name = fileNameRef.current;
    if (!key || !currentKdf || !currentPayload || !name) {
      throw new Error("Vault belum terbuka.");
    }

    // Re-read the file and refuse to write if another device changed it.
    let current: {
      comparable: boolean;
      bytes: Uint8Array | null;
      snapshot: DiskSnapshot | null;
    };
    try {
      current = await readCurrentDisk();
    } catch {
      throw new Error(
        "Tidak bisa memeriksa file di disk. Penyimpanan dibatalkan agar data tidak tertimpa.",
      );
    }

    if (current.comparable && snapshotRef.current) {
      const decision = decideSave(snapshotRef.current, current.snapshot);
      if (decision.kind === "conflict") {
        conflictRef.current = decision.conflict;
        setSyncConflict(decision.conflict);
        setSyncConflictError(null);
        throw new Error(
          "Konflik sync terdeteksi. Pilih Muat Ulang atau Simpan Salinan Konflik sebelum menyimpan.",
        );
      }
    }

    const bytes = serializeVaultBytes(
      encryptPayload(currentPayload, key, currentKdf),
    );
    if (handleRef.current) {
      // Query only: the write grant is requested once at unlock, so this stays
      // silent. If it is still missing we stop with an actionable message and
      // let the UI offer "ask again" / download instead of losing the edits.
      const granted = await hasWriteAccess(handleRef.current);
      setWritePermission(granted ? "granted" : "denied");
      if (!granted) {
        throw new Error("Izin tulis file ditolak.");
      }
      await persistVault(targetFromHandle(handleRef.current), bytes);
    } else {
      await persistVault({ kind: "fallback", name }, bytes);
      persistedRef.current = true;
    }

    let snapshot = await createDiskSnapshot(bytes, Date.now());
    if (handleRef.current) {
      try {
        const onDisk = await handleRef.current.getFile();
        snapshot = await createDiskSnapshot(bytes, onDisk.lastModified);
      } catch {
        /* keep the freshly computed snapshot */
      }
    }

    setSnapshot(snapshot);
    clearConflict();
    setDirty(false);
  }, [readCurrentDisk, setSnapshot, clearConflict]);

  const requestWriteAccess = useCallback(async () => {
    const handle = handleRef.current;
    if (!handle) {
      setWritePermission(null);
      return true;
    }
    const granted = await ensureHandlePermission(handle, "readwrite");
    setWritePermission(granted ? "granted" : "denied");
    return granted;
  }, []);

  const commitItems = useCallback((items: VaultItem[]) => {
    const current = payloadRef.current;
    if (!current) return;
    const next: VaultPayload = {
      ...current,
      vaultMeta: {
        ...current.vaultMeta,
        updatedAt: new Date().toISOString(),
      },
      items,
    };
    payloadRef.current = next;
    setPayload(next);
    setDirty(true);
  }, []);

  const addItem = useCallback(
    (item: VaultItem) => {
      const current = payloadRef.current;
      if (!current) return;
      commitItems([item, ...current.items]);
    },
    [commitItems],
  );

  const updateItem = useCallback(
    (item: VaultItem) => {
      const current = payloadRef.current;
      if (!current) return;
      commitItems(
        current.items.map((existing) =>
          existing.id === item.id ? item : existing,
        ),
      );
    },
    [commitItems],
  );

  const deleteItem = useCallback(
    (id: string) => {
      const current = payloadRef.current;
      if (!current) return;
      commitItems(current.items.filter((existing) => existing.id !== id));
    },
    [commitItems],
  );

  const toggleFavorite = useCallback(
    (id: string) => {
      const current = payloadRef.current;
      if (!current) return;
      commitItems(
        current.items.map((existing) =>
          existing.id === id
            ? {
                ...existing,
                favorite: !existing.favorite,
                updatedAt: new Date().toISOString(),
              }
            : existing,
        ),
      );
    },
    [commitItems],
  );

  const importItems = useCallback(
    (incoming: VaultItem[]) => {
      const current = payloadRef.current;
      if (!current || incoming.length === 0) return 0;
      const prepared = incoming.map((item) => normalizeItem(item));
      commitItems([...prepared, ...current.items]);
      return prepared.length;
    },
    [commitItems],
  );

  const exportPlaintext = useCallback(async (format: PlaintextFormat) => {
    const current = payloadRef.current;
    if (!current) throw new Error("Vault belum terbuka.");
    const base = exportBaseName(fileNameRef.current);
    if (format === "json") {
      downloadTextFile(
        `${base}.json`,
        plaintextExportJson(current),
        "application/json;charset=utf-8",
      );
      return;
    }
    downloadTextFile(
      `${base}.csv`,
      plaintextExportCsv(current.items),
      "text/csv;charset=utf-8",
    );
  }, []);

  const checkForSyncConflict = useCallback(async () => {
    const baseline = snapshotRef.current;
    if (!baseline) return false;

    let current: {
      comparable: boolean;
      bytes: Uint8Array | null;
      snapshot: DiskSnapshot | null;
    };
    try {
      current = await readCurrentDisk();
    } catch (error) {
      setSyncConflictError(
        error instanceof Error
          ? error.message
          : "Gagal membaca file vault di disk.",
      );
      return false;
    }

    if (!current.comparable) return false;

    const state = detectSyncConflict(baseline, current.snapshot);
    if (state.status === "conflict") {
      conflictRef.current = state.conflict;
      setSyncConflict(state.conflict);
      setSyncConflictError(null);
      return true;
    }
    return false;
  }, [readCurrentDisk]);

  const resolveSyncConflict = useCallback(
    async (action: "reload" | "copy") => {
      if (!conflictRef.current) return;
      setBusy(true);
      setSyncConflictError(null);
      try {
        if (action === "reload") {
          const current = await readCurrentDisk();
          if (!current.comparable || !current.bytes || !current.snapshot) {
            throw new Error("File terbaru tidak ditemukan di disk.");
          }
          const key = keyRef.current;
          if (!key) {
            throw new Error(
              "Vault sudah terkunci. Buka ulang dengan Master Password.",
            );
          }
          const { payload: reloaded, file } = decryptPayloadWithKey(
            current.bytes,
            key,
          );
          kdfRef.current = file.kdf;
          payloadRef.current = reloaded;
          setKdf(file.kdf);
          setPayload(reloaded);
          setSnapshot(current.snapshot);
          setDirty(false);
          clearConflict();
          lastActivityRef.current = Date.now();
          return;
        }

        const key = keyRef.current;
        const kdf = kdfRef.current;
        const payload = payloadRef.current;
        const name = fileNameRef.current;
        if (!key || !kdf || !payload || !name) {
          throw new Error("Vault belum terbuka.");
        }
        const bytes = serializeVaultBytes(encryptPayload(payload, key, kdf));
        const targetName = conflictCopyName(name);

        if (handleRef.current) {
          const target = await chooseSaveTarget(targetName);
          if (!target) return; // picker cancelled; keep the modal open
          await persistVault(target, bytes, { remember: false });
        } else {
          // Never overwrite the fallback record with the conflict copy.
          downloadVaultBytes(targetName, bytes);
        }

        const current = await readCurrentDisk();
        if (current.comparable) {
          setSnapshot(current.snapshot);
        }
        clearConflict();
        setDirty(true);
      } catch (error) {
        setSyncConflictError(
          error instanceof Error
            ? error.message
            : "Gagal menyelesaikan konflik sync.",
        );
      } finally {
        setBusy(false);
      }
    },
    [readCurrentDisk, setSnapshot, clearConflict],
  );

  const clearSyncConflict = useCallback(() => {
    clearConflict();
  }, [clearConflict]);

  const downloadCurrentVault = useCallback(async () => {
    const key = keyRef.current;
    const currentKdf = kdfRef.current;
    const currentPayload = payloadRef.current;
    const name = fileNameRef.current;
    if (!key || !currentKdf || !currentPayload || !name) return;

    const bytes = serializeVaultBytes(
      encryptPayload(currentPayload, key, currentKdf),
    );
    downloadVaultBytes(name, bytes);
  }, []);

  // Reset the idle timer on genuine user activity while unlocked.
  useEffect(() => {
    if (status !== "unlocked") return;
    lastActivityRef.current = Date.now();
    const reset = () => {
      lastActivityRef.current = Date.now();
    };
    const events: Array<keyof WindowEventMap> = [
      "pointerdown",
      "keydown",
      "mousemove",
      "touchstart",
      "wheel",
    ];
    for (const event of events) {
      window.addEventListener(event, reset, { passive: true });
    }
    return () => {
      for (const event of events) {
        window.removeEventListener(event, reset);
      }
    };
  }, [status]);

  // Auto-lock countdown.
  useEffect(() => {
    if (status !== "unlocked") {
      setSecondsUntilLock(0);
      return;
    }
    const tick = () => {
      const limit = autoLockRef.current * 60_000;
      const remaining = Math.max(
        0,
        limit - (Date.now() - lastActivityRef.current),
      );
      setSecondsUntilLock(Math.ceil(remaining / 1000));
      if (remaining <= 0) {
        if (quickUnlockRef.current && keyRef.current) {
          softLockVault();
        } else {
          lockVault();
        }
      }
    };
    tick();
    const interval = window.setInterval(tick, 1_000);
    return () => window.clearInterval(interval);
  }, [status, lockVault, softLockVault]);

  // Cmd/Ctrl + L to lock immediately.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        event.key.toLowerCase() === "l" &&
        statusRef.current === "unlocked"
      ) {
        event.preventDefault();
        lockVault();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lockVault]);

  const value = useMemo<VaultContextValue>(
    () => ({
      status,
      payload,
      fileName,
      storageMode,
      kdf,
      busy,
      dirty,
      autoLockMinutes,
      secondsUntilLock,
      setAutoLockMinutes,
      createNewVault,
      unlockVault,
      lockVault,
      saveVault,
      writePermission,
      requestWriteAccess,
      downloadCurrentVault,
      addItem,
      updateItem,
      deleteItem,
      toggleFavorite,
      importItems,
      exportPlaintext,
      diskSnapshot,
      syncConflict,
      syncConflictError,
      checkForSyncConflict,
      resolveSyncConflict,
      clearSyncConflict,
      quickUnlockActive,
      pinLocked,
      enableQuickUnlock,
      disableQuickUnlock,
      unlockWithPin,
    }),
    [
      status,
      payload,
      fileName,
      storageMode,
      kdf,
      busy,
      dirty,
      autoLockMinutes,
      secondsUntilLock,
      setAutoLockMinutes,
      createNewVault,
      unlockVault,
      lockVault,
      saveVault,
      writePermission,
      requestWriteAccess,
      downloadCurrentVault,
      addItem,
      updateItem,
      deleteItem,
      toggleFavorite,
      importItems,
      exportPlaintext,
      diskSnapshot,
      syncConflict,
      syncConflictError,
      checkForSyncConflict,
      resolveSyncConflict,
      clearSyncConflict,
      quickUnlockActive,
      pinLocked,
      enableQuickUnlock,
      disableQuickUnlock,
      unlockWithPin,
    ],
  );

  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>;
}

export function useVault(): VaultContextValue {
  const context = useContext(VaultContext);
  if (!context) {
    throw new Error("useVault harus dipakai di dalam <VaultProvider>.");
  }
  return context;
}