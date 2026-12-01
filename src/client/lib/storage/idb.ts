/** Minimal promise wrapper around IndexedDB for handles + fallback bytes. */

const DB_NAME = "azvault";
const DB_VERSION = 1;
const STORE_HANDLES = "handles";
const STORE_FILES = "files";

export type StoreName = typeof STORE_HANDLES | typeof STORE_FILES;

let dbPromise: Promise<IDBDatabase> | null = null;

function indexedDbAvailable(): boolean {
  return typeof indexedDB !== "undefined";
}

function openDb(): Promise<IDBDatabase> {
  if (!indexedDbAvailable()) {
    return Promise.reject(new Error("IndexedDB tidak tersedia di browser ini."));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_HANDLES)) {
        db.createObjectStore(STORE_HANDLES);
      }
      if (!db.objectStoreNames.contains(STORE_FILES)) {
        db.createObjectStore(STORE_FILES);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Gagal membuka IndexedDB."));
  });

  return dbPromise;
}

async function withStore<T>(
  store: StoreName,
  mode: IDBTransactionMode,
  run: (objectStore: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(store, mode);
    let request: IDBRequest<T>;
    try {
      request = run(transaction.objectStore(store));
    } catch (error) {
      reject(error);
      return;
    }
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Operasi IndexedDB gagal."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Transaksi IndexedDB dibatalkan."));
  });
}

export async function putRecord<T>(
  store: StoreName,
  key: string,
  value: T,
): Promise<void> {
  await withStore(store, "readwrite", (objectStore) =>
    objectStore.put(value, key),
  );
}

export async function getRecord<T>(
  store: StoreName,
  key: string,
): Promise<T | null> {
  const value = await withStore<T | undefined>(store, "readonly", (objectStore) =>
    objectStore.get(key),
  );
  return value ?? null;
}

export async function deleteRecord(
  store: StoreName,
  key: string,
): Promise<void> {
  await withStore(store, "readwrite", (objectStore) =>
    objectStore.delete(key),
  );
}

export const stores = {
  handles: STORE_HANDLES,
  files: STORE_FILES,
} as const;