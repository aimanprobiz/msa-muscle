import type { English, Entry, Token } from "./book";
import { cut } from "./cut";

/**
 * English that you wrote or pasted in for a book that came without any. Like corrections, it is kept apart and laid over
 * the rough English, which can be made again. It belongs to words and not to a page, since pages change with the text size.
 */

export interface Edit {
  text: string;
  at: number;
}
/** By place: "chapter,paragraph,first word,last word", or for a heading "chapter". */
export type Edits = Record<string, Edit>;

/** A stretch of a paragraph, both ends included. */
export interface Stretch {
  chapter: number;
  para: number;
  from: number;
  to: number;
}
interface Text {
  chapter: number;
  paras: Token[][];
  entries: Entry[];
}

/** English from one word on, up to the next. Without a text there is none yet. */
export type Line = [start: number, text: string | undefined, yours?: boolean];
interface Span {
  from: number;
  to: number;
  text?: string;
  yours?: boolean;
}

const placeOf = (key: string): Stretch | undefined => {
  const [chapter, para, from, to] = key.split(",").map(Number);
  return to === undefined ? undefined : { chapter, para, from, to };
};
const keyOf = (s: Stretch) => [s.chapter, s.para, s.from, s.to].join();

/** What is left of a span on both sides of a stretch. */
function around(s: Span, from: number, to: number, tokens: Token[], entries: Entry[]): Span[] {
  if (s.to < from || s.from > to) return [s];
  const words = s.text?.split(" "), sentence = tokens.slice(s.from, s.to + 1);
  const part = (a: number, b: number) => words && words.slice(a ? cut(sentence, entries, words, a) : 0, cut(sentence, entries, words, b)).join(" ");
  const out: Span[] = [];
  if (s.from < from) out.push({ ...s, to: from - 1, text: part(0, from - s.from) });
  if (s.to > to) out.push({ ...s, from: to + 1, text: part(to + 1 - s.from, sentence.length) });
  return out;
}

/** The English of the paragraphs that you changed, with the rest of each as it was. */
export function withEdits({ chapter, paras, entries }: Text, english: Record<number, English[number]> | undefined, edits: Edits): Record<number, Line[]> | undefined {
  const mine = Object.entries(edits).flatMap(([key, e]) => {
    const s = placeOf(key);
    return s?.chapter === chapter && s.from <= s.to && s.to < (paras[s.para]?.length ?? 0) ? [{ ...s, ...e }] : [];
  });
  if (!mine.length) return english;
  const out: Record<number, Line[]> = { ...english };
  for (const p of new Set(mine.map((e) => e.para))) {
    const count = paras[p].length, old = english?.[p];
    let spans: Span[] = old?.length ? old.map(([from, text], i) => ({ from, to: (old[i + 1]?.[0] ?? count) - 1, text })) : [{ from: 0, to: count - 1 }];
    // two devices can have changed the same words, and then the later change counts
    for (const { from, to, text } of mine.filter((e) => e.para === p).sort((a, b) => a.at - b.at)) {
      spans = [...spans.flatMap((s) => around(s, from, to, paras[p], entries)), { from, to, text, yours: true }];
    }
    out[p] = spans.sort((a, b) => a.from - b.from).map((s) => [s.from, s.text, s.yours]);
  }
  return out;
}

/** Takes your English off these words, and off these headings. What you wrote for the words around them stays. */
export function without(edits: Edits, texts: Text[], places: Stretch[], headings: number[]): Edits {
  let out = Object.entries(edits).filter(([key]) => !headings.some((c) => key === `${c}`));
  for (const { chapter, para, from, to } of places) {
    out = out.flatMap(([key, e]): [string, Edit][] => {
      const s = placeOf(key);
      const text = texts.find((t) => t.chapter === chapter);
      if (!s || s.chapter !== chapter || s.para !== para || !text?.paras[para]) return [[key, e]];
      return around({ ...s, text: e.text }, from, to, text.paras[para], text.entries).map((r) => [keyOf({ chapter, para, from: r.from, to: r.to }), { ...e, text: r.text ?? "" }]);
    });
  }
  return Object.fromEntries(out);
}

/** A part of a page to give English to: a heading, or some words of a paragraph. */
export type Part = { heading: number } | Stretch;

/** Keeps the new English of some parts of a page. */
export function withParts(edits: Edits, texts: Text[], parts: { part: Part; text: string }[], at: number): Edits {
  const out = without(edits, texts, parts.flatMap(({ part }) => ("heading" in part ? [] : [part])), []);
  for (const { part, text } of parts) out["heading" in part ? `${part.heading}` : keyOf(part)] = { text, at };
  return out;
}

const sentences = (s: string) => s.replace(/([.?!]["”’)\]]*)\s+/g, "$1\n").split("\n");

/**
 * Shares a pasted text out over the parts of a page. With as many paragraphs as there are parts it is simply one each.
 * Otherwise the lengths say what belongs where. A heading without a line of its own gets nothing, and keeps what it had.
 */
export function share(text: string, parts: { heading: boolean; size: number }[]): (string | undefined)[] {
  const blocks = text.split(/\s*\n\s*/).map((b) => b.replace(/^#+\s+/, "").replace(/\*\*(.+?)\*\*/g, "$1").trim()).filter(Boolean);
  if (blocks.length === parts.length) return blocks;
  const paras = parts.filter((p) => !p.heading).length;
  if (blocks.length === paras) return parts.map((p) => (p.heading ? undefined : blocks.shift()));
  const bits = blocks.flatMap((b, block) => (blocks.length < paras ? sentences(b) : [b]).map((s) => ({ s, block })));
  const reach = [0];
  bits.forEach((b, i) => reach.push(reach[i] + b.s.length));
  const wide = reach[bits.length] || 1, all = parts.reduce((n, p) => n + p.size, 0) || 1;
  // best[k]: how badly the first k bits fit the parts so far, and how many of them went before the last part
  let best = reach.map((_, k) => (k ? Infinity : 0));
  const from: number[][] = [];
  for (const p of parts) {
    const next = best.map(() => Infinity), start = best.map(() => 0);
    for (let k = 0; k <= bits.length; k++) {
      for (let j = p.heading ? Math.max(0, k - 1) : 0; j <= k; j++) {
        const off = p.heading && j === k ? 0.02 : Math.abs((reach[k] - reach[j]) / wide - p.size / all);
        if (best[j] + off < next[k]) [next[k], start[k]] = [best[j] + off, j];
      }
    }
    best = next;
    from.push(start);
  }
  const out: (string | undefined)[] = [];
  let k = bits.length;
  for (let i = parts.length - 1; i >= 0; i--) {
    const j = from[i][k];
    const mine = bits.slice(j, k);
    out[i] = parts[i].heading && !mine.length ? undefined : mine.map((b, n) => (n ? (b.block === mine[n - 1].block ? " " : "\n") : "") + b.s).join("");
    k = j;
  }
  return out;
}
