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

import { zeroize } from "@/lib/crypto/bytes";
import {
  createVault as createVaultDocument,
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
import type { FsHandle } from "@/lib/storage/fs-access";
import {
  downloadVaultBytes,
  persistVault,
  targetFromHandle,
  type SaveTarget,
  type SelectedVault,
} from "@/lib/storage/vault-storage";

const AUTO_LOCK_KEY = "azvault-autolock-minutes";
export const DEFAULT_AUTO_LOCK_MINUTES = 5;
export const MIN_AUTO_LOCK_MINUTES = 1;
export const MAX_AUTO_LOCK_MINUTES = 30;

export type VaultStatus = "locked" | "unlocked";
export type StorageMode = "fs" | "fallback";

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
  downloadCurrentVault: () => Promise<void>;
  addItem: (item: VaultItem) => void;
  updateItem: (item: VaultItem) => void;
  deleteItem: (id: string) => void;
  toggleFavorite: (id: string) => void;
};

const VaultContext = createContext<VaultContextValue | null>(null);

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

  // Secrets live only in refs so React never renders or serialises them.
  const keyRef = useRef<Uint8Array | null>(null);
  const handleRef = useRef<FsHandle | null>(null);
  const kdfRef = useRef<KdfParams | null>(null);
  const payloadRef = useRef<VaultPayload | null>(null);
  const fileNameRef = useRef<string | null>(null);
  const lastActivityRef = useRef(Date.now());
  const statusRef = useRef<VaultStatus>("locked");
  const autoLockRef = useRef(autoLockMinutes);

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

        zeroize(keyRef.current);
        keyRef.current = key;
        pendingKey = null;
        kdfRef.current = file.kdf;
        handleRef.current =
          input.target.kind === "fs" ? input.target.handle : null;
        payloadRef.current = newPayload;
        fileNameRef.current = input.target.name;

        setFileName(input.target.name);
        setStorageMode(input.target.kind);
        setKdf(file.kdf);
        setPayload(newPayload);
        setDirty(false);
        setStatus("unlocked");
        lastActivityRef.current = Date.now();
      } catch (error) {
        zeroize(pendingKey);
        throw error;
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  const unlockVault = useCallback(async (input: UnlockVaultInput) => {
    setBusy(true);
    try {
      const { payload: unlocked, file, key } = await openVault(
        input.source.bytes,
        input.masterPassword,
      );

      zeroize(keyRef.current);
      keyRef.current = key;
      kdfRef.current = file.kdf;
      handleRef.current = input.source.handle ?? null;
      payloadRef.current = unlocked;
      fileNameRef.current = input.source.name;

      setFileName(input.source.name);
      setStorageMode(input.source.mode);
      setKdf(file.kdf);
      setPayload(unlocked);
      setDirty(false);
      setStatus("unlocked");
      lastActivityRef.current = Date.now();
    } finally {
      setBusy(false);
    }
  }, []);

  const saveVault = useCallback(async () => {
    const key = keyRef.current;
    const currentKdf = kdfRef.current;
    const currentPayload = payloadRef.current;
    const name = fileNameRef.current;
    if (!key || !currentKdf || !currentPayload || !name) {
      throw new Error("Vault belum terbuka.");
    }

    const bytes = serializeVaultBytes(
      encryptPayload(currentPayload, key, currentKdf),
    );
    if (handleRef.current) {
      await persistVault(targetFromHandle(handleRef.current), bytes);
    } else {
      await persistVault({ kind: "fallback", name }, bytes);
    }
    setDirty(false);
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
      if (remaining <= 0) lockVault();
    };
    tick();
    const interval = window.setInterval(tick, 1_000);
    return () => window.clearInterval(interval);
  }, [status, lockVault]);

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
      downloadCurrentVault,
      addItem,
      updateItem,
      deleteItem,
      toggleFavorite,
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
      downloadCurrentVault,
      addItem,
      updateItem,
      deleteItem,
      toggleFavorite,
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