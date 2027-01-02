import { fits, splitBook, type Book, type English, type EnglishFile, type Part } from "./book";
import type { Edits } from "./edits";
import type { Fixes } from "./fixes";
import type { Counted } from "./pages";
import type { Saved } from "./saved";

/**
 * Everything lives on the device first. Sync (src/sync.ts) copies from here: each change also leaves a note, `dirty:` and
 * the name of what changed, that stays until the change has reached the account.
 */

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
  /** the warning on rough English is only a small sign, until it is tapped */
  smallWarning: boolean;
  /** has been told how to bring the tools back while reading */
  toldTools: boolean;
  /** has tapped a word, so nobody needs to say that you can */
  tappedWord: boolean;
}

export const defaults: Settings = { tashkil: true, size: 30, theme: "dark", front: "word", deep: false, smallWarning: false, toldTools: false, tappedWord: false };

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

/** What goes to your account. The rest, such as counted pages, is worked out on each device. */
export const synced = (key: string) => /^(word|book|part|place|marks|fixes|edits):|^settings$/.test(key);
const hearing = new Set<() => void>();
/** Tells when something changed that sync should send. */
export const onChange = (fn: () => void) => (hearing.add(fn), () => void hearing.delete(fn));

type Op = [key: string, value: unknown];
let notes = 0;

/** Writes or, without a value, removes: all of it or nothing. `quiet` is for what came from the account. */
export async function write(ops: Op[], quiet = false): Promise<void> {
  if (!ops.length) return;
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(["books", "kv"], "readwrite");
    const kv = tx.objectStore("kv"), books = tx.objectStore("books");
    for (const [key, value] of ops) {
      if (key.startsWith("book:")) value === undefined ? books.delete(key.slice(5)) : books.put(value);
      else value === undefined ? kv.delete(key) : kv.put(value, key);
      if (!quiet && synced(key)) kv.put(`${Date.now()}.${++notes}`, `dirty:${key}`);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
  if (!quiet) hearing.forEach((fn) => fn());
}

export const read = <T>(key: string) =>
  key.startsWith("book:") ? run<T | undefined>("books", "readonly", (s) => s.get(key.slice(5))) : run<T | undefined>("kv", "readonly", (s) => s.get(key));
/** The names of everything stored that starts like this. */
export const keysOf = (start: string) =>
  start === "book:" ? run("books", "readonly", (s) => s.getAllKeys()).then((k) => k.map((id) => `book:${id}`)) : run("kv", "readonly", (s) => s.getAllKeys(IDBKeyRange.bound(start, `${start}\uffff`))).then((k) => k.map(String));

export const listBooks = () => run<Book[]>("books", "readonly", (s) => s.getAll());
/** Keeps a book. The chapters of a prepared book go in parts, before the book that points to them. */
export async function saveBook(b: Book) {
  if (!b.own && !b.split) {
    const { book, parts } = splitBook(b);
    const old = (await keysOf(`part:${b.id}:`)).filter((k) => Number(k.slice(k.lastIndexOf(":") + 1)) >= parts.length);
    return write([...old.map((k): Op => [k, undefined]), [`pages:${b.id}`, undefined], ...parts.map((p, i): Op => [`part:${b.id}:${i}`, p]), [`book:${b.id}`, book]]);
  }
  await write([[`book:${b.id}`, b]]);
}

/** Puts a book from a backup back, with its text, your place and your bookmarks: all of it or nothing. */
export async function putBook(b: Book, parts: Part[], place: Place | undefined, marks: Mark[], fixes: Fixes = {}, edits: Edits = {}) {
  const ops = parts.map((p, i): Op => [`part:${b.id}:${i}`, p]);
  if (place) ops.push([`place:${b.id}`, place]);
  if (marks.length) ops.push([`marks:${b.id}`, marks]);
  if (Object.keys(fixes).length) ops.push([`fixes:${b.id}`, fixes]);
  if (Object.keys(edits).length) ops.push([`edits:${b.id}`, edits]);
  await write([...ops, [`book:${b.id}`, b]]);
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
  await write([...parts.map(([i, part]): Op => [`part:${book.id}:${i}`, part]), [`book:${book.id}`, { ...book, credits: file.credits ?? book.credits, chapters }]]);
}

/** Removes the book with its parts and your place in it. */
export async function removeBook(id: string, quiet = false) {
  const names = [...(await keysOf(`part:${id}:`)), ...(await keysOf(`rough:${id}:`)), `pages:${id}`, `place:${id}`, `marks:${id}`, `fixes:${id}`, `edits:${id}`, `book:${id}`];
  const here: Op[] = [];
  for (const k of names) if ((await read(k)) !== undefined) here.push([k, undefined]);
  await write(here, quiet);
}

/** The short samples that came with earlier versions. Words saved from them stay. */
export async function clearOld() {
  for (const id of ["al-fusul-a-short-seerah", "riyad-as-salihin-hadith", "bidayat-al-hidayah-on-worship"]) await removeBook(id);
}

const get = <T>(key: string) => run<T | undefined>("kv", "readonly", (s) => s.get(key));
const put = (key: string, value: unknown) => write([[key, value]]);

export async function loadSettings(): Promise<Settings> {
  const s = { ...defaults, ...(await get<Settings>("settings")) };
  // "auto" was the old default, stored with any other change, so it is no choice of the reader's
  return ["dark", "light", "device"].includes(s.theme) ? s : { ...s, theme: defaults.theme };
}
export const hasSettings = async () => (await get("settings")) !== undefined;
export const saveSettings = (s: Settings) => put("settings", s);
export const loadPlace = (book: string) => get<Place>(`place:${book}`);
/** Only another spot is news for your other devices. Opening a book where you left it, or other page numbers, isn't. */
export async function savePlace(book: string, p: Place) {
  const old = await loadPlace(book);
  await write([[`place:${book}`, { ...p, at: Date.now() }]], !!old && old.chapter === p.chapter && old.para === p.para && (old.word ?? 0) === (p.word ?? 0));
}
/** A place from a backup keeps the time you last read there. */
export const savePlaceAsIs = (book: string, p: Place) => put(`place:${book}`, p);
export const loadMarks = async (book: string) => (await get<Mark[]>(`marks:${book}`)) ?? [];
export const saveMarks = (book: string, m: Mark[]) => put(`marks:${book}`, m);
export const loadFixes = async (book: string) => (await get<Fixes>(`fixes:${book}`)) ?? {};
export const saveFixes = (book: string, f: Fixes) => put(`fixes:${book}`, f);
export const loadEdits = async (book: string) => (await get<Edits>(`edits:${book}`)) ?? {};
export const saveEdits = (book: string, e: Edits) => put(`edits:${book}`, e);
export const loadPart = (book: string, i: number) => get<Part>(`part:${book}:${i}`);
export const savePart = (book: string, i: number, p: Part) => put(`part:${book}:${i}`, p);
export const listWords = () => run<Saved[]>("kv", "readonly", (s) => s.getAll(IDBKeyRange.bound("word:", "word:\uffff")));
export const saveWord = (w: Saved) => put(`word:${w.id}`, w);
export const loadCount = (book: string) => get<Counted>(`pages:${book}`);
/** Rough English that this device made for a chapter. It can be made again, so it is neither synced nor in a backup. */
export interface Rough {
  title?: string;
  /** by paragraph. One that isn't translated yet is missing. */
  paras: Record<number, English[number]>;
}
export const loadRough = (book: string, i: number) => get<Rough>(`rough:${book}:${i}`);
export const saveRough = (book: string, i: number, r: Rough) => put(`rough:${book}:${i}`, r);
export const saveCount = (book: string, c: Counted) => put(`pages:${book}`, c);

/** Puts what came from the account in place, unless the thing was changed here meanwhile. `note` is the note read before. */
export async function settleOne(key: string, note: string | undefined, value: { put?: unknown } | undefined, keep: boolean, more: [string, unknown][]): Promise<boolean> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["books", "kv"], "readwrite");
    const kv = tx.objectStore("kv"), books = tx.objectStore("books");
    let done = false;
    const asked = kv.get(`dirty:${key}`);
    asked.onsuccess = () => {
      if (asked.result !== note) return;
      done = true;
      if (value) {
        if (key.startsWith("book:")) value.put === undefined ? books.delete(key.slice(5)) : books.put(value.put);
        else value.put === undefined ? kv.delete(key) : kv.put(value.put, key);
      }
      if (!keep) kv.delete(`dirty:${key}`);
      for (const [k, v] of more) v === undefined ? kv.delete(k) : kv.put(v, k);
    };
    tx.oncomplete = () => resolve(done);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}
