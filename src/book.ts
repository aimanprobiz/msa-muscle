/** The prepared-book file written by prepare/prepare.py. */

export type Piece = [text: string, meaning: string];

/** One change on the way from the root to the word. Positions count letters without their marks. */
export type Step = [text: string, note: string, rootLetters: number[], changedLetters: number[]];

export interface Entry {
  gloss?: string;
  /** the meaning is your own, so it is shown as you wrote it */
  own?: boolean;
  root?: string[];
  lemma?: string;
  wazn?: string;
  kind?: string;
  form?: number;
  who?: string;
  mood?: "nasb" | "jazm";
  passive?: boolean;
  num?: string;
  gen?: string;
  before?: Piece[];
  after?: Piece[];
  rebuilt?: boolean;
  /** borrowed from another language */
  loan?: boolean;
  steps?: Step[];
}

export interface Extra {
  /** role in the sentence */
  r?: string;
  /** the reading of the whole word is unsure */
  u?: boolean;
  /** only the last vowel is unsure */
  n?: boolean;
  /** you corrected this word: where the correction is kept. Added when the page is shown, never stored in a book. */
  fix?: string;
  /** text that closes the paragraph */
  z?: string;
}

/** text before the word, the word as printed, the word with tashkil, entry number */
export type Token = [pre: string, plain: string, vowelled: string, entry: number, extra?: Extra];

/** For each paragraph its sentences in English, each with the word it starts at. */
export type English = [word: number, text: string][][];

export interface Chapter {
  title: string;
  /** a chapter that is translated has this too */
  titleEn?: string;
  english?: English;
  /** the part of the book it belongs to */
  part?: string;
  /** a smaller heading inside the chapter before it */
  sub?: boolean;
  paras: Token[][];
  /** how long it is, when its text is kept apart */
  words?: number;
}

export interface Book {
  format: "msa-muscle-book";
  version: 1;
  id: string;
  title: string;
  titleEn?: string;
  author?: string;
  source?: string;
  credits?: string;
  /** made on this device from a PDF or pasted text: the chapters are kept as parts, and prepared one by one */
  own?: boolean;
  /** a prepared book whose chapters are kept as parts, so that a whole book opens quickly */
  split?: boolean;
  entries: Entry[];
  chapters: Chapter[];
}

/** One chapter of a book made on this device. It has only `raw` until its tashkil and word details are ready. */
export interface Part {
  raw: string[];
  paras?: Token[][];
  entries?: Entry[];
  english?: English;
}

/** Take the chapters out of a prepared book, each with only the word details that it needs. */
export function splitBook(b: Book): { book: Book; parts: Part[] } {
  const parts = b.chapters.map((c): Part => {
    const entries: Entry[] = [];
    const moved = new Map<number, number>();
    const paras = c.paras.map((p) => p.map((t): Token => {
      const e = b.entries[t[3]];
      if (!e) return t;
      if (!moved.has(t[3])) moved.set(t[3], entries.push(e) - 1);
      const copy = [...t] as Token;
      copy[3] = moved.get(t[3])!;
      return copy;
    }));
    return { raw: [], paras, entries, english: c.english };
  });
  const chapters = b.chapters.map((c) => ({ ...c, english: undefined, paras: [], words: c.paras.reduce((n, p) => n + p.length, 0) }));
  return { book: { ...b, split: true, entries: [], chapters }, parts };
}

/** The chapter that a smaller heading belongs to. */
export function mainOf(b: Book, chapter: number): number {
  while (chapter > 0 && b.chapters[chapter].sub) chapter--;
  return chapter;
}

const isToken = (t: unknown) =>
  Array.isArray(t) && typeof t[0] === "string" && typeof t[1] === "string" && typeof t[2] === "string" && typeof t[3] === "number" && (t[4] == null || typeof t[4] === "object");

/** Whether every chapter can be shown. */
export const checkChapters = (chapters: unknown): chapters is Chapter[] =>
  Array.isArray(chapters) && chapters.length > 0 &&
  chapters.every((c: Partial<Chapter> | null) => typeof c?.title === "string" && Array.isArray(c.paras) && c.paras.every((p) => Array.isArray(p) && p.every(isToken)));

export function parseBook(text: string): Book {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("This file isn't a prepared book. Choose the .json book file.");
  }
  const b = data as Partial<Book> | null;
  if (b?.format !== "msa-muscle-book" || !b.id || !Array.isArray(b.chapters) || !Array.isArray(b.entries)) {
    throw new Error("This file isn't a prepared book. Choose the .json book file.");
  }
  if (b.version !== 1) {
    throw new Error("This book was prepared for a newer version of the app. Reload the app, then try again.");
  }
  if (!b.chapters.length) throw new Error("This book file has no chapters, so there is nothing to read. Download it again.");
  if (typeof b.title !== "string" || !checkChapters(b.chapters)) throw new Error("This book file is damaged, so it wasn't added. Download it again.");
  // these say that the text is on the device already, which is never so for a file
  delete b.own;
  delete b.split;
  return b as Book;
}

/** A small file that adds the English to a book that is already on the device. */
export interface EnglishFile {
  format: "msa-muscle-english";
  version: 1;
  /** the id of the book, and its title for messages */
  book: string;
  title: string;
  credits?: string;
  /** by chapter number; `words` is how many words each paragraph has, to check that it's the same text */
  chapters: Record<string, { title: string; words: number[]; english: English }>;
}

/** What "Add a book file" was given: a book, or the English for one. */
export function parseFile(text: string): Book | EnglishFile {
  let data: Partial<EnglishFile> | null = null;
  try {
    data = JSON.parse(text);
  } catch {
    // parseBook explains it
  }
  if (data?.format !== "msa-muscle-english") return parseBook(text);
  if (data.version !== 1) throw new Error("This English file was made for a newer version of the app. Reload the app, then try again.");
  if (!data.book || !data.chapters) throw new Error("This English file is damaged. Download it again.");
  return data as EnglishFile;
}

/** Whether the English of a chapter belongs to this text. */
export const fits = (paras: Token[][], words: number[]) => paras.length === words.length && paras.every((p, i) => p.length === words[i]);
