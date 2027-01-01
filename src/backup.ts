import { checkChapters, type Book, type Part } from "./book";
import type { Edits } from "./edits";
import type { Fixes } from "./fixes";
import { inOrder, markId } from "./marks";
import { checkWords, restore, type Saved } from "./saved";
import { hasSettings, listBooks, loadEdits, loadFixes, loadMarks, loadPart, loadPlace, loadSettings, listWords, putBook, saveEdits, saveFixes, saveMarks, savePlaceAsIs, saveSettings, type Mark, type Place, type Settings } from "./store";

/** Everything on this device in one file, and back again. Bringing it back only adds: nothing on the device is lost. */

interface Kept {
  book: Book;
  /** the text of each chapter */
  parts: Part[];
  place?: Place;
  marks: Mark[];
  /** words you corrected. Backups from before 31 December 2026 have none. */
  fixes?: Fixes;
  /** English you wrote or pasted in. Backups from before 1 January 2027 can have none. */
  edits?: Edits;
}
interface Backup {
  settings?: Settings;
  words: Saved[];
  books: Kept[];
}

const DAMAGED = "This backup is damaged, so nothing was changed.";

/** In pieces, one for each book, because a whole book is long. */
export async function makeBackup(): Promise<Blob> {
  const pieces = [`{"format":"msa-muscle-backup","version":1,"settings":${JSON.stringify(await loadSettings())},"words":${JSON.stringify(await listWords())},"books":[`];
  const books = (await listBooks()).filter((b) => b.chapters.length); // an empty one, from a damaged file, holds nothing
  for (const [n, book] of books.entries()) {
    const parts: Part[] = [];
    if (book.own || book.split) {
      for (let i = 0; i < book.chapters.length; i++) {
        const part = await loadPart(book.id, i);
        if (!part) throw new Error(`The text of ${book.titleEn ?? book.title} couldn't be read, so no backup was made.`);
        parts.push(part);
      }
    }
    const kept: Kept = { book, parts, place: await loadPlace(book.id), marks: await loadMarks(book.id), fixes: await loadFixes(book.id), edits: await loadEdits(book.id) };
    pieces.push((n ? "," : "") + JSON.stringify(kept));
  }
  return new Blob([...pieces, "]}"], { type: "application/json" });
}

const isNumber = (n: unknown) => typeof n === "number" && Number.isFinite(n);
const spot = (p: Partial<Mark> | null | undefined) => !!p && isNumber(p.chapter) && isNumber(p.para);

function checkKept(k: Partial<Kept> | null): boolean {
  const { book, parts, place, marks, fixes = {}, edits = {} } = k ?? {};
  if (!book || book.format !== "msa-muscle-book" || typeof book.id !== "string" || typeof book.title !== "string" || !Array.isArray(book.entries)) return false;
  if (!Array.isArray(parts) || !Array.isArray(marks) || !checkChapters(book.chapters)) return false;
  if ((book.own || book.split) && parts.length !== book.chapters.length) return false;
  if (!fixes || typeof fixes !== "object" || !Object.values(fixes).every((f) => typeof f?.was === "string" && typeof f.word === "string" && isNumber(f.at) && (f.gloss === undefined || typeof f.gloss === "string"))) return false;
  if (!edits || typeof edits !== "object" || !Object.values(edits).every((e) => typeof e?.text === "string" && isNumber(e.at))) return false;
  const whole = parts.every((p) => Array.isArray(p?.raw) && p.raw.every((r) => typeof r === "string") && (!p.paras || (Array.isArray(p.entries) && checkChapters([{ title: "", paras: p.paras }]))));
  return whole && (!place || spot(place)) && marks.every((m) => spot(m) && isNumber(m.word) && typeof m.text === "string");
}

/** Reads a backup of everything, or one from before that has only words. */
export function parseBackup(text: string): Backup {
  let data: { format?: string; version?: number; words?: unknown; books?: unknown; settings?: Settings } | null = null;
  try {
    data = JSON.parse(text);
  } catch { /* handled below */ }
  if (data?.format === "msa-muscle-book" || data?.format === "msa-muscle-english") throw new Error("This is a book file, not a backup. Add it on the Home screen.");
  if (data?.format !== "msa-muscle-backup" && data?.format !== "msa-muscle-words") throw new Error("This file isn't a backup. Choose the file you saved from this page.");
  if (data.version !== 1) throw new Error("This backup comes from a newer version of the app. Reload the app, then try again.");
  const books = data.format === "msa-muscle-words" ? [] : data.books;
  if (!checkWords(data.words) || !Array.isArray(books) || !books.every(checkKept)) throw new Error(DAMAGED);
  return { settings: data.settings, words: data.words, books };
}

/** The place and the marks count words, so they only fit the same text. */
const sameText = (a: Book, b: Book) => a.chapters.length === b.chapters.length && a.chapters.every((c, i) => c.title === b.chapters[i].title && c.words === b.chapters[i].words);

export interface Restored {
  words: number;
  books: number;
  /** books that were here already, and got a later place, more bookmarks, corrections or English of your own */
  updated: number;
}

/** Adds what this device doesn't have. Of a word or a reading place that both have, the later one stays. */
export async function restoreBackup(b: Backup): Promise<Restored> {
  const out: Restored = { words: 0, books: 0, updated: 0 };
  const fresh = !(await hasSettings());
  const here = new Map((await listBooks()).map((x) => [x.id, x]));
  for (const { book, parts, place, marks, fixes = {}, edits = {} } of b.books) {
    const mine = here.get(book.id);
    if (!mine) {
      await putBook(book, parts, place, marks, fixes, edits);
      out.books++;
    } else if (sameText(mine, book)) {
      const [was, old] = [await loadPlace(book.id), await loadMarks(book.id)];
      const later = !!place && (place.at ?? 0) > (was?.at ?? 0);
      if (later) await savePlaceAsIs(book.id, place);
      const known = new Set(old.map(markId));
      const more = marks.filter((m) => !known.has(markId(m)));
      if (more.length) await saveMarks(book.id, inOrder([...old, ...more]));
      const own = await loadFixes(book.id);
      const newer = Object.entries(fixes).filter(([key, f]) => f.at > (own[key]?.at ?? 0));
      if (newer.length) await saveFixes(book.id, { ...own, ...Object.fromEntries(newer) });
      const written = await loadEdits(book.id);
      const added = Object.entries(edits).filter(([key, e]) => e.at > (written[key]?.at ?? 0));
      if (added.length) await saveEdits(book.id, { ...written, ...Object.fromEntries(added) });
      if (later || more.length || newer.length || added.length) out.updated++;
    }
  }
  out.words = await restore(b.words);
  if (fresh && b.settings && typeof b.settings === "object") await saveSettings(b.settings);
  return out;
}
