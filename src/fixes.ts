import type { Entry, Token } from "./book";

/** Words that you corrected. They are kept apart from the book and laid over its text, so each one can be undone. */

export interface Fix {
  /** the word as the book has it. When the book changes there, the correction no longer counts. */
  was: string;
  /** the word with your tashkil */
  word: string;
  /** what the dictionary says about it, when the tashkil changed */
  entry?: Entry;
  /** your meaning */
  gloss?: string;
  at: number;
}
/** By place, "chapter,paragraph,word", or for the word everywhere in the book, "=word". */
export type Fixes = Record<string, Fix>;

export const everywhere = (word: string) => `=${word}`;

/** The text of a chapter with your corrections in it. */
export function applyFixes(text: { paras: Token[][]; entries: Entry[] }, chapter: number, fixes: Fixes): { paras: Token[][]; entries: Entry[] } {
  if (!Object.keys(fixes).length) return text;
  const entries = [...text.entries];
  const paras = text.paras.map((para, p) => {
    let changed = false;
    const next = para.map((t, w): Token => {
      const place = `${chapter},${p},${w}`;
      const key = fixes[place]?.was === t[2] ? place : everywhere(t[2]);
      const fix = Object.hasOwn(fixes, key) ? fixes[key] : undefined;
      if (!fix) return t;
      changed = true;
      const base = fix.entry ?? entries[t[3]];
      const entry = fix.gloss ? { ...base, gloss: fix.gloss, own: true } : base;
      const extra = { ...t[4], fix: key };
      delete extra.u;
      delete extra.n;
      if (fix.word !== t[2]) delete extra.r; // it was worked out from the old ending
      return [t[0], t[1], fix.word, entry ? entries.push(entry) - 1 : -1, extra];
    });
    return changed ? next : para;
  });
  return { paras, entries };
}

// ---------- changing the vowels of a letter ----------

const MARK = "\u064b-\u065f\u0670\u06d6-\u06ed\u08f0-\u08f2\u0640";
/** The letters of a word, each with what is written on it. */
export const cut = (word: string): string[] => word.match(new RegExp(`[^${MARK}][${MARK}]*`, "g")) ?? [];

export const SHADDA = "\u0651";
export const VOWELS = [["\u064e", "Fatha"], ["\u0650", "Kasra"], ["\u064f", "Damma"], ["\u0652", "Sukun"], ["\u064b", "Fathatan"], ["\u064d", "Kasratan"], ["\u064c", "Dammatan"]] as const;
const SAME: Record<string, string> = { "\u06e1": "\u0652", "\u08f0": "\u064b", "\u08f1": "\u064c", "\u08f2": "\u064d" };
const ANY = /[\u064b-\u0650\u0652\u06e1\u08f0-\u08f2]/g;

export function vowelOf(letter: string): string {
  const v = letter.match(ANY)?.[0] ?? "";
  return SAME[v] ?? v;
}
/** Puts another vowel on a letter, or none. The other marks stay. */
export function withVowel(letter: string, vowel: string): string {
  const [c, ...marks] = letter.replace(ANY, "");
  const shadda = marks.includes(SHADDA) ? SHADDA : "";
  return c + shadda + vowel + marks.filter((m) => m !== SHADDA).join("");
}
export function withShadda(letter: string, on: boolean): string {
  const rest = letter.replaceAll(SHADDA, "");
  return on ? rest[0] + SHADDA + rest.slice(1) : rest;
}
