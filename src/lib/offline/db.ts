"use client";

export type OfflineStoreName =
  | "expenses"
  | "transfers"
  | "categories"
  | "daily_limit_settings"
  | "daily_limits"
  | "outbox"
  | "meta";

const DB_NAME = "moneylog-offline-v1";
const DB_VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;

export function isIndexedDBAvailable(): boolean {
  return typeof window !== "undefined" && "indexedDB" in window;
}

export function openOfflineDB(): Promise<IDBDatabase> {
  if (!isIndexedDBAvailable()) {
    return Promise.reject(new Error("IndexedDB unavailable"));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("expenses")) {
        const s = db.createObjectStore("expenses", { keyPath: "id" });
        s.createIndex("expense_date", "expense_date", { unique: false });
      }
      if (!db.objectStoreNames.contains("transfers")) {
        const s = db.createObjectStore("transfers", { keyPath: "id" });
        s.createIndex("transfer_date", "transfer_date", { unique: false });
      }
      if (!db.objectStoreNames.contains("categories")) {
        db.createObjectStore("categories", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("daily_limit_settings")) {
        const s = db.createObjectStore("daily_limit_settings", {
          keyPath: "id",
        });
        s.createIndex("effective_from", "effective_from", { unique: false });
      }
      if (!db.objectStoreNames.contains("daily_limits")) {
        const s = db.createObjectStore("daily_limits", { keyPath: "id" });
        s.createIndex("limit_date", "limit_date", { unique: false });
      }
      if (!db.objectStoreNames.contains("outbox")) {
        const s = db.createObjectStore("outbox", { keyPath: "opId" });
        s.createIndex("createdAt", "createdAt", { unique: false });
      }
      if (!db.objectStoreNames.contains("meta")) {
        db.createObjectStore("meta", { keyPath: "key" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error("Failed to open IndexedDB"));
    };
  });

  return dbPromise;
}

export async function idbGetAll<T>(store: OfflineStoreName): Promise<T[]> {
  if (!isIndexedDBAvailable()) return [];
  const db = await openOfflineDB();
  return new Promise<T[]>((resolve, reject) => {
    const tx = db.transaction(store, "readonly");
    const req = tx.objectStore(store).getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

export async function idbGet<T>(
  store: OfflineStoreName,
  key: IDBValidKey
): Promise<T | undefined> {
  if (!isIndexedDBAvailable()) return undefined;
  const db = await openOfflineDB();
  return new Promise<T | undefined>((resolve, reject) => {
    const tx = db.transaction(store, "readonly");
    const req = tx.objectStore(store).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

export async function idbPut<T>(
  store: OfflineStoreName,
  value: T
): Promise<void> {
  if (!isIndexedDBAvailable()) return;
  const db = await openOfflineDB();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    tx.objectStore(store).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function idbPutMany<T>(
  store: OfflineStoreName,
  values: T[]
): Promise<void> {
  if (!isIndexedDBAvailable() || values.length === 0) return;
  const db = await openOfflineDB();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    const os = tx.objectStore(store);
    for (const v of values) {
      os.put(v);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function idbDelete(
  store: OfflineStoreName,
  key: IDBValidKey
): Promise<void> {
  if (!isIndexedDBAvailable()) return;
  const db = await openOfflineDB();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    tx.objectStore(store).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function idbClearStore(store: OfflineStoreName): Promise<void> {
  if (!isIndexedDBAvailable()) return;
  const db = await openOfflineDB();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    tx.objectStore(store).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAllOfflineData(): Promise<void> {
  if (!isIndexedDBAvailable()) return;
  const stores: OfflineStoreName[] = [
    "expenses",
    "transfers",
    "categories",
    "daily_limit_settings",
    "daily_limits",
    "outbox",
    "meta",
  ];
  for (const s of stores) {
    await idbClearStore(s);
  }
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  const row = await idbGet<{ key: string; value: T }>("meta", key);
  return row?.value;
}

export async function setMeta<T>(key: string, value: T): Promise<void> {
  await idbPut("meta", { key, value });
}

