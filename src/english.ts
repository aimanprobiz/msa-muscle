import type { Entry, Token } from "./book";
import { cut } from "./cut";
import type { Line, Part } from "./edits";

/** A place in the text: chapter, paragraph, word. */
type At = [chapter: number, para: number, word: number];

export interface Piece {
  /** the heading of a chapter that starts on the page */
  title?: string;
  text?: string;
  part: Part;
}
export interface PageEnglish {
  pieces: Piece[];
  /** some of the page has no translation */
  missing: boolean;
  /** some of it is what you wrote or pasted, and some of it isn't */
  yours: boolean;
  others: boolean;
}

interface Source {
  chapter: number;
  title?: string;
  /** the heading is on this page */
  heading: boolean;
  paras: Token[][];
  entries: Entry[];
  /** by paragraph */
  english?: Record<number, Line[]>;
}

/** A heading or some words of a paragraph, as they are on a page. */
export type OnPage<C> = { c: C; part: Part };

/** What is on the page from `first` to `last`, in its order. */
export function partsOf<C extends Pick<Source, "chapter" | "title" | "heading" | "paras">>(chapters: C[], first: At, last: At): OnPage<C>[] {
  const out: OnPage<C>[] = [];
  for (const c of chapters) {
    if (c.heading) out.push({ c, part: { heading: c.chapter } });
    if (c.chapter < first[0] || c.chapter > last[0]) continue;
    c.paras.forEach((tokens, para) => {
      const count = tokens.length;
      const from = c.chapter === first[0] ? (para < first[1] ? count : para === first[1] ? first[2] : 0) : 0;
      const to = c.chapter === last[0] ? (para > last[1] ? -1 : para === last[1] ? last[2] : count - 1) : count - 1;
      if (from <= to) out.push({ c, part: { chapter: c.chapter, para, from, to } });
    });
  }
  return out;
}

/** The Arabic of a part of a page, without added tashkil, to be translated elsewhere. */
export function arabicOf({ c, part }: OnPage<{ arabic: string; paras: Token[][] }>): string {
  if ("heading" in part) return c.arabic;
  const text = c.paras[part.para].slice(part.from, part.to + 1).map(([pre, word, , , extra]) => pre + word + (extra?.z ?? "")).join("");
  // what stands before the first word can still belong to the page before
  return (part.from ? text.replace(/^[\s.,،؛:!?؟»)\]]+/, "") : text).trim();
}

/** The English for the words from `first` to `last`. Of a sentence that runs over the edge of the page only the part on this page is given, with dots on that side. */
export function englishOf(chapters: Source[], first: At, last: At): PageEnglish {
  const out: PageEnglish = { pieces: [], missing: false, yours: false, others: false };
  for (const { c, part } of partsOf(chapters, first, last)) {
    if ("heading" in part) {
      if (c.title) out.pieces.push({ title: c.title, part });
      continue;
    }
    const { para, from, to } = part;
    const tokens = c.paras[para], all = c.english?.[para];
    if (!all?.length) {
      out.missing = true;
      continue;
    }
    const text = all.flatMap(([start, t, yours], i) => {
      const end = (all[i + 1]?.[0] ?? tokens.length) - 1;
      if (start > to || end < from) return [];
      if (t === undefined) return (out.missing = true), [];
      out[yours ? "yours" : "others"] = true;
      if (start >= from && end <= to) return t ? [t] : [];
      const words = t.split(" ");
      const sentence = tokens.slice(start, end + 1);
      // the next page starts at the same place, so nothing is said twice or left out
      const [a, b] = [cut(sentence, c.entries, words, from - start), cut(sentence, c.entries, words, to + 1 - start)];
      const ended = (w: string) => /[.?!][”’)]*$/.test(w);
      return a < b && t ? [`${a && !ended(words[a - 1]) ? "… " : ""}${words.slice(a, b).join(" ")}${b < words.length && !ended(words[b - 1]) ? " …" : ""}`] : [];
    });
    if (text.length) out.pieces.push({ text: text.join(" "), part });
  }
  return out;
}
