import type { Book, Part } from "./book";
import type { Saved } from "./saved";

/** Everything lives on the device first. Sync will copy from here later. */

export interface Place {
  chapter: number;
  para: number;
}

export interface Settings {
  tashkil: boolean;
  size: number;
  theme: "auto" | "light" | "dark";
  /** what a review card shows first */
  front: "word" | "sentence";
}

export const defaults: Settings = { tashkil: true, size: 30, theme: "auto", front: "word" };

let opening: Promise<IDBDatabase> | undefined;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open("msa-muscle-2", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("books", { keyPath: "id" });
      req.result.createObjectStore("kv");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      opening = undefined;
      reject(req.error);
    };
  });
  return opening;
}

async function run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

export const listBooks = () => run<Book[]>("books", "readonly", (s) => s.getAll());
export const saveBook = (b: Book) => run("books", "readwrite", (s) => s.put(b));

/** Removes the book with its parts and your place in it. */
export async function removeBook(id: string) {
  await run("kv", "readwrite", (s) => s.delete(IDBKeyRange.bound(`part:${id}:`, `part:${id}:\uffff`)));
  await run("kv", "readwrite", (s) => s.delete(`place:${id}`));
  await run("books", "readwrite", (s) => s.delete(id));
}

const get = <T>(key: string) => run<T | undefined>("kv", "readonly", (s) => s.get(key));
const put = (key: string, value: unknown) => run("kv", "readwrite", (s) => s.put(value, key));

export const loadSettings = async (): Promise<Settings> => ({ ...defaults, ...(await get<Settings>("settings")) });
export const saveSettings = (s: Settings) => put("settings", s);
export const loadPlace = (book: string) => get<Place>(`place:${book}`);
export const savePlace = (book: string, p: Place) => put(`place:${book}`, p);
export const loadPart = (book: string, i: number) => get<Part>(`part:${book}:${i}`);
export const savePart = (book: string, i: number, p: Part) => put(`part:${book}:${i}`, p);
export const listWords = () => run<Saved[]>("kv", "readonly", (s) => s.getAll(IDBKeyRange.bound("word:", "word:\uffff")));
export const saveWord = (w: Saved) => put(`word:${w.id}`, w);
