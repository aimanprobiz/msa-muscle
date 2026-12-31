import { fits, splitBook, type Book, type EnglishFile, type Part } from "./book";
import type { Fixes } from "./fixes";
import type { Counted } from "./pages";
import type { Saved } from "./saved";

/** Everything lives on the device first. Sync will copy from here later. */

export interface Place {
  chapter: number;
  para: number;
  /** the first word on the page */
  word?: number;
  /** what the page was called, for the shelf */
  page?: number;
  of?: number;
  /** when you last read here */
  at?: number;
}

/** A page you marked, kept by its first word, so that it stays right when the text size changes. */
export interface Mark {
  chapter: number;
  para: number;
  word: number;
  /** the words that the page starts with, for the list */
  text: string;
  at: number;
}

export interface Settings {
  tashkil: boolean;
  size: number;
  /** the look the app opens in. "device" follows the phone or computer */
  theme: "dark" | "light" | "device";
  /** what a review card shows first */
  front: "word" | "sentence";
  /** word details show how the word is built, not only its meaning */
  deep: boolean;
}

export const defaults: Settings = { tashkil: true, size: 30, theme: "dark", front: "word", deep: false };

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
/** Keeps a book. The chapters of a prepared book go in parts, before the book that points to them. */
export async function saveBook(b: Book) {
  if (!b.own && !b.split) {
    const { book, parts } = splitBook(b);
    await dropParts(b.id);
    await run("kv", "readwrite", (s) => parts.map((p, i) => s.put(p, `part:${b.id}:${i}`))[0]);
    b = book;
  }
  await run("books", "readwrite", (s) => s.put(b));
}

/** Puts a book from a backup back, with its text, your place and your bookmarks: all of it or nothing. */
export async function putBook(b: Book, parts: Part[], place: Place | undefined, marks: Mark[], fixes: Fixes = {}) {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(["books", "kv"], "readwrite");
    const kv = tx.objectStore("kv");
    parts.forEach((p, i) => kv.put(p, `part:${b.id}:${i}`));
    if (place) kv.put(place, `place:${b.id}`);
    if (marks.length) kv.put(marks, `marks:${b.id}`);
    if (Object.keys(fixes).length) kv.put(fixes, `fixes:${b.id}`);
    tx.objectStore("books").put(b);
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

/** Adds the English to a book on this device. The text, your place and your words stay as they are. */
export async function saveEnglish(file: EnglishFile) {
  const book = (await listBooks()).find((b) => b.id === file.book);
  if (!book) throw new Error(`This is only the English for ${file.title}. Add the book file first, then this one.`);
  const chapters = [...book.chapters];
  const parts: [number, Part][] = [];
  for (const [key, c] of Object.entries(file.chapters)) {
    const i = Number(key);
    const part = await loadPart(book.id, i);
    if (!chapters[i] || !part?.paras || !fits(part.paras, c.words)) throw new Error("This English was made for another version of the book. Add the newest book file first.");
    chapters[i] = { ...chapters[i], titleEn: c.title };
    parts.push([i, { ...part, english: c.english }]);
  }
  for (const [i, part] of parts) await savePart(book.id, i, part);
  await run("books", "readwrite", (s) => s.put({ ...book, credits: file.credits ?? book.credits, chapters }));
}

const dropParts = async (id: string) => {
  await run("kv", "readwrite", (s) => s.delete(IDBKeyRange.bound(`part:${id}:`, `part:${id}:\uffff`)));
  await run("kv", "readwrite", (s) => s.delete(`pages:${id}`));
};

/** Removes the book with its parts and your place in it. */
export async function removeBook(id: string) {
  await dropParts(id);
  await run("kv", "readwrite", (s) => s.delete(`place:${id}`));
  await run("kv", "readwrite", (s) => s.delete(`marks:${id}`));
  await run("kv", "readwrite", (s) => s.delete(`fixes:${id}`));
  await run("books", "readwrite", (s) => s.delete(id));
}

/** The short samples that came with earlier versions. Words saved from them stay. */
export async function clearOld() {
  for (const id of ["al-fusul-a-short-seerah", "riyad-as-salihin-hadith", "bidayat-al-hidayah-on-worship"]) await removeBook(id);
}

const get = <T>(key: string) => run<T | undefined>("kv", "readonly", (s) => s.get(key));
const put = (key: string, value: unknown) => run("kv", "readwrite", (s) => s.put(value, key));

export async function loadSettings(): Promise<Settings> {
  const s = { ...defaults, ...(await get<Settings>("settings")) };
  // "auto" was the old default, stored with any other change, so it is no choice of the reader's
  return ["dark", "light", "device"].includes(s.theme) ? s : { ...s, theme: defaults.theme };
}
export const hasSettings = async () => (await get("settings")) !== undefined;
export const saveSettings = (s: Settings) => put("settings", s);
export const loadPlace = (book: string) => get<Place>(`place:${book}`);
export const savePlace = (book: string, p: Place) => put(`place:${book}`, { ...p, at: Date.now() });
/** A place from a backup keeps the time you last read there. */
export const savePlaceAsIs = (book: string, p: Place) => put(`place:${book}`, p);
export const loadMarks = async (book: string) => (await get<Mark[]>(`marks:${book}`)) ?? [];
export const saveMarks = (book: string, m: Mark[]) => put(`marks:${book}`, m);
export const loadFixes = async (book: string) => (await get<Fixes>(`fixes:${book}`)) ?? {};
export const saveFixes = (book: string, f: Fixes) => put(`fixes:${book}`, f);
export const loadPart = (book: string, i: number) => get<Part>(`part:${book}:${i}`);
export const savePart = (book: string, i: number, p: Part) => put(`part:${book}:${i}`, p);
export const listWords = () => run<Saved[]>("kv", "readonly", (s) => s.getAll(IDBKeyRange.bound("word:", "word:\uffff")));
export const saveWord = (w: Saved) => put(`word:${w.id}`, w);
export const loadCount = (book: string) => get<Counted>(`pages:${book}`);
export const saveCount = (book: string, c: Counted) => put(`pages:${book}`, c);
