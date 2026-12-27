/** Letter and vowel-mark helpers. The Python twin is prepare/prepare.py; prepare/parity.py checks that both agree. */

export const HARAKAT = "\u064b\u064c\u064d\u064e\u064f\u0650\u0651\u0652\u0670";
export const SHADDA = "\u0651";
export const STOP = /[.،؛:؟!()[\]«»{}﴿﴾"]/;
const WORD = /[\u0621-\u063a\u0641-\u0652\u0670\u0671]+/g;

export type Letter = [c: string, marks: Set<string>];

export const bare = (s: string) => s.replace(/[\u064b-\u0652\u0670\u0640]/g, "").replaceAll("\u0671", "ا");

export function letters(s: string): Letter[] {
  const out: Letter[] = [];
  for (const c of s.replaceAll("\u0640", "").replaceAll("\u0671", "ا")) {
    if (!HARAKAT.includes(c)) out.push([c, new Set()]);
    else if (out.length) out[out.length - 1][1].add(c);
  }
  return out;
}

const order = (c: string) => (c === SHADDA ? "" : c);
export const write = (ls: Letter[]) =>
  ls.map(([c, m]) => c + [...m].sort((a, b) => (order(a) < order(b) ? -1 : 1)).join("")).join("");

export const loose = (c: string) => ("أإآا".includes(c) ? "ا" : c);

/** Repair small slips in spelling and put the marks in one order. */
export function tidy(w: string): string {
  w = w.replace(/إ(?![\u064b-\u0652])/g, "إِ").replace(/ا(\u064b)/g, "$1ا");
  const ls = letters(w);
  ls.forEach((l, i) => {
    if ("اى".includes(l[0]) && i > 0 && !l[1].has("\u064b")) l[1] = new Set(l[1].has("\u0670") ? ["\u0670"] : []);
  });
  return write(ls);
}

/** Dictionary spelling to book spelling. */
export function pretty(s: string): string {
  s = s.replaceAll("ٱلْ", "الْ").replaceAll("ٱل", "ال").replaceAll("ٱ", "ا").replaceAll("+", "");
  return s.replace(/(?<=[\u0621-\u064a\u0651])(?<!^)(?<![\u064e\u064f\u0650اأإآ])ا(?!$|\u064b)/g, "َا");
}

export interface RawToken {
  pre: string;
  src: string;
  post?: string;
}

export function tokenize(paragraph: string): RawToken[] {
  const toks: RawToken[] = [];
  let last = 0;
  for (const m of paragraph.matchAll(WORD)) {
    toks.push({ pre: paragraph.slice(last, m.index), src: m[0] });
    last = m.index + m[0].length;
  }
  if (toks.length) toks[toks.length - 1].post = paragraph.slice(last);
  return toks;
}

/** Runs of about a sentence for the tashkil model. */
export function chunks(toks: RawToken[], size = 40): number[][] {
  const out: number[][] = [];
  let cur: number[] = [];
  toks.forEach((t, i) => {
    if (cur.length && ((STOP.test(t.pre) && cur.length >= 12) || cur.length >= size)) {
      out.push(cur);
      cur = [];
    }
    cur.push(i);
  });
  if (cur.length) out.push(cur);
  return out;
}

export function vowelledInSource(w: string): boolean {
  const ls = letters(w);
  const need = ls.slice(0, -1).filter(([c]) => !"اىآ".includes(c));
  return ls.length > 1 && need.length > 0 && need.filter(([, m]) => m.size).length >= 0.7 * need.length;
}
