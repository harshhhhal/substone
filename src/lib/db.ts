/** Small IndexedDB key-value store. Everything stays on this computer. */
import { withBackendSync, type Store, type StoreName } from './sync';

let dbp: Promise<IDBDatabase> | null = null;

function open() {
  dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('subtitle-studio', 1);
    req.onupgradeneeded = () => ['projects', 'blobs', 'kv'].forEach((n) => req.result.createObjectStore(n));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

async function run<T>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(req.result as T);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

const local: Store = {
  get: <T>(s: StoreName, k: string) => run<T | undefined>(s, 'readonly', (o) => o.get(k)),
  all: <T>(s: StoreName) => run<T[]>(s, 'readonly', (o) => o.getAll()),
  put: (s: StoreName, k: string, v: unknown) => run<void>(s, 'readwrite', (o) => o.put(v, k)),
  del: (s: StoreName, k: string) => run<void>(s, 'readwrite', (o) => o.delete(k)),
};

/** With a backend configured, projects are also saved to its database. */
export const db = withBackendSync(local, import.meta.env?.VITE_API_URL as string | undefined);
