import type { English } from "./book";

/** A place in the text: chapter, paragraph, word. */
type At = [chapter: number, para: number, word: number];

export interface Piece {
  /** the heading of a chapter that starts on the page */
  title?: string;
  text?: string;
}
export interface PageEnglish {
  pieces: Piece[];
  /** some of the page has no translation */
  missing: boolean;
}

interface Source {
  chapter: number;
  title?: string;
  /** the heading is on this page */
  heading: boolean;
  /** words in each paragraph */
  words: number[];
  english?: English;
}

/** The English for the words from `first` to `last`. A sentence that runs over the edge of the page is given whole, with dots on that side. */
export function englishOf(chapters: Source[], first: At, last: At): PageEnglish {
  const out: PageEnglish = { pieces: [], missing: false };
  for (const c of chapters) {
    if (c.heading && c.title) out.pieces.push({ title: c.title });
    if (c.chapter < first[0] || c.chapter > last[0]) continue;
    c.words.forEach((count, p) => {
      const from = c.chapter === first[0] ? (p < first[1] ? count : p === first[1] ? first[2] : 0) : 0;
      const to = c.chapter === last[0] ? (p > last[1] ? -1 : p === last[1] ? last[2] : count - 1) : count - 1;
      if (from > to) return;
      const all = c.english?.[p];
      if (!all?.length) return void (out.missing = true);
      const text = all.flatMap(([start, t], i) => {
        const end = (all[i + 1]?.[0] ?? count) - 1;
        return start > to || end < from ? [] : [`${start < from ? "… " : ""}${t}${end > to ? " …" : ""}`];
      });
      out.pieces.push({ text: text.join(" ") });
    });
  }
  return out;
}
