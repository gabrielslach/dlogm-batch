export interface StoredLut {
  id: string;
  name: string;
  text: string;
  addedAt: number;
}

const DB = "dlogm";
const STORE = "luts";

const open = () =>
  new Promise<IDBDatabase>((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () =>
      r.result.createObjectStore(STORE, { keyPath: "id" });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });

async function run<T>(
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open();
  return new Promise<T>((res, rej) => {
    const t = db.transaction(STORE, mode);
    const rq = fn(t.objectStore(STORE));
    t.oncomplete = () => {
      db.close();
      res(rq.result);
    };
    t.onerror = t.onabort = () => {
      db.close();
      rej(t.error);
    };
  });
}

export const listLuts = () =>
  run("readonly", (s) => s.getAll() as IDBRequest<StoredLut[]>);
export const putLut = (l: StoredLut) => run("readwrite", (s) => s.put(l));
export const deleteLut = (id: string) => run("readwrite", (s) => s.delete(id));
