/** The prepared-book file written by prepare/prepare.py. */

export type Piece = [text: string, meaning: string];

/** One change on the way from the root to the word. Positions count letters without their marks. */
export type Step = [text: string, note: string, rootLetters: number[], changedLetters: number[]];

export interface Entry {
  gloss?: string;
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
  /** text that closes the paragraph */
  z?: string;
}

/** text before the word, the word as printed, the word with tashkil, entry number */
export type Token = [pre: string, plain: string, vowelled: string, entry: number, extra?: Extra];

export interface Chapter {
  title: string;
  paras: Token[][];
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
  entries: Entry[];
  chapters: Chapter[];
}

/** One chapter of a book made on this device. It has only `raw` until its tashkil and word details are ready. */
export interface Part {
  raw: string[];
  paras?: Token[][];
  entries?: Entry[];
}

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
  return b as Book;
}
