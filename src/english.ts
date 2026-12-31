import type { English, Entry, Token } from "./book";
import { cut } from "./cut";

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
  paras: Token[][];
  entries: Entry[];
  /** by paragraph */
  english?: Record<number, English[number]>;
}

/** The Arabic from `first` to `last`, without added tashkil, to be translated elsewhere. */
export function arabicOf(chapters: Pick<Source, "chapter" | "title" | "heading" | "paras">[], first: At, last: At): string {
  const out: string[] = [];
  for (const c of chapters) {
    if (c.heading && c.title) out.push(c.title);
    if (c.chapter < first[0] || c.chapter > last[0]) continue;
    c.paras.forEach((tokens, p) => {
      const from = c.chapter === first[0] ? (p < first[1] ? tokens.length : p === first[1] ? first[2] : 0) : 0;
      const to = c.chapter === last[0] ? (p > last[1] ? -1 : p === last[1] ? last[2] : tokens.length - 1) : tokens.length - 1;
      const text = tokens.slice(from, to + 1).map(([pre, word, , , extra]) => pre + word + (extra?.z ?? "")).join("");
      // what stands before the first word can still belong to the page before
      if (text) out.push((from ? text.replace(/^[\s.,،؛:!?؟»)\]]+/, "") : text).trim());
    });
  }
  return out.join("\n\n");
}

/** The English for the words from `first` to `last`. Of a sentence that runs over the edge of the page only the part on this page is given, with dots on that side. */
export function englishOf(chapters: Source[], first: At, last: At): PageEnglish {
  const out: PageEnglish = { pieces: [], missing: false };
  for (const c of chapters) {
    if (c.heading && c.title) out.pieces.push({ title: c.title });
    if (c.chapter < first[0] || c.chapter > last[0]) continue;
    c.paras.forEach((tokens, p) => {
      const count = tokens.length;
      const from = c.chapter === first[0] ? (p < first[1] ? count : p === first[1] ? first[2] : 0) : 0;
      const to = c.chapter === last[0] ? (p > last[1] ? -1 : p === last[1] ? last[2] : count - 1) : count - 1;
      if (from > to) return;
      const all = c.english?.[p];
      if (!all?.length) return void (out.missing = true);
      const text = all.flatMap(([start, t], i) => {
        const end = (all[i + 1]?.[0] ?? count) - 1;
        if (start > to || end < from) return [];
        if (start >= from && end <= to) return [t];
        const words = t.split(" ");
        const sentence = tokens.slice(start, end + 1);
        // the next page starts at the same place, so nothing is said twice or left out
        const [a, b] = [cut(sentence, c.entries, words, from - start), cut(sentence, c.entries, words, to + 1 - start)];
        const ended = (w: string) => /[.?!][”’)]*$/.test(w);
        return a < b ? [`${a && !ended(words[a - 1]) ? "… " : ""}${words.slice(a, b).join(" ")}${b < words.length && !ended(words[b - 1]) ? " …" : ""}`] : [];
      });
      if (text.length) out.pieces.push({ text: text.join(" ") });
    });
  }
  return out;
}
