import type { Entry, Token } from "./book";

/**
 * Where to cut the English of a sentence that runs over the edge of a page.
 * The English isn't matched word by word, so the place is worked out from the meanings and names
 * of the words on both sides, from how far into the sentence the page ends, and from commas.
 */

const PAST: Record<string, string> = Object.fromEntries(
  ("said say,told tell,went go,gone go,came come,gave give,given give,took take,taken take,made make,saw see,seen see,knew know,known know,left leave,sent send,stood stand,sat sit,rose rise," +
    "fought fight,brought bring,thought think,bought buy,heard hear,found find,held hold,kept keep,met meet,led lead,fell fall,fled flee,rode ride,wrote write,written write,ate eat,drank drink," +
    "began begin,begun begin,broke break,broken break,chose choose,chosen choose,drew draw,drove drive,struck strike,threw throw,wept weep,slept sleep,spoke speak,spoken speak,swore swear,put put," +
    "built build,caught catch,dug dig,hid hide,laid lay,lost lose,paid pay,ran run,sold sell,set set,spent spend,taught teach,wore wear,won win,died die,men man,women woman,people person," +
    "children child,sons son,wives wife,feet foot,was be,were be,is be,are be,had have,has have,did do,done do,better good,best good,killed kill").split(",").map((x) => x.split(" ")),
);
const EMPTY = new Set("a an the of to in on at by for from with and or but that this these those it its he him his she her they them their i me my you your we us our who whom which what as be is was were are been had have has do did not no so then than there into up out one name pl etc someone something".split(" "));

const letters = (w: string) => w.toLowerCase().replace(/’s$|'s$/, "").replace(/[^a-z]/g, "");
export function stem(word: string): string {
  let w = letters(word);
  w = PAST[w] ?? w;
  if (w.length > 5) w = w.replace(/(ing|ed|es|ly|er)$/, "");
  w = w.replace(/s$/, "").replace(/(.)\1$/, "$1").replace(/[ey]$/, "").replace(/i$/, "");
  return w;
}
/** The consonants of a name, so that Hudhayfa and Ḥudhayfah are the same. */
const bones = (w: string) => w.toLowerCase().normalize("NFD").replace(/^(al|an|as|ash|at|ath|ad|adh|az|ar)-/, "").replace(/[^a-z]/g, "").replace(/[aeiouyw]/g, "").replace(/(.)\1/g, "$1").replace(/h$/, "");

const plain = (t: Token) => t[1].replace(/[\u064b-\u065f\u0670ـ]/g, "");
/** the words of صلى الله عليه وسلم, which is one sign in the English */
function blessing(tokens: Token[]): Set<number> {
  const out = new Set<number>();
  tokens.forEach((t, i) => {
    if (/^صل[ىي]$/.test(plain(t)) && tokens[i + 1] && /^الله$/.test(plain(tokens[i + 1])) && tokens[i + 2] && plain(tokens[i + 2]) === "عليه") {
      for (let k = i; k < i + 4 && k < tokens.length; k++) out.add(k);
    }
  });
  return out;
}

/** How many words of the English belong to the first `at` words of the sentence. `tokens` are all its words. */
export function cut(tokens: Token[], entries: Entry[], words: string[], at: number): number {
  const m = words.length;
  if (at <= 0) return 0;
  if (at >= tokens.length || m < 2) return m;
  const signs = blessing(tokens);
  const size = tokens.map((t, i) => (signs.has(i) ? 0.3 : 1 + plain(t).length / 3));
  const total = size.reduce((a, b) => a + b, 0);
  const upTo: number[] = [0];
  size.forEach((s, i) => upTo.push(upTo[i] + s));
  const lengths = words.map((w) => 1 + w.length / 4);
  const wide = lengths.reduce((a, b) => a + b, 0);
  const reach: number[] = [0];
  lengths.forEach((l, i) => reach.push(reach[i] + l));
  const stems = words.map(stem);
  const names = words.map((w) => (/^[^a-zA-Z]*([a-z]{2,3}-)?[A-Z]/.test(w) ? bones(w) : ""));

  // where each Arabic word is in the English: the nearest place that has its meaning
  const found: { i: number; j: number; sure: number }[] = [];
  tokens.forEach((t, i) => {
    const e = entries[t[3]];
    const here = (upTo[i] + size[i] / 2) / total;
    let places: number[] = [];
    let sure = 1;
    if (signs.has(i)) {
      if (/^صل/.test(plain(t))) places = words.flatMap((w, j) => (w.includes("ﷺ") ? [j] : []));
    } else if (e?.gloss) {
      const gloss = e.gloss.replace(/\([^)]*\)/g, " ").split(/[^A-Za-z'’-]+/).filter(Boolean);
      const want = new Set(gloss.filter((g) => !EMPTY.has(letters(g))).map(stem).filter((s) => s.length > 1));
      places = stems.flatMap((s, j) => (want.has(s) ? [j] : []));
      if (!places.length && (e.kind === "name" || /^[A-Z]/.test(e.gloss))) {
        const b = new Set(gloss.map(bones).filter((s) => s.length > 1));
        places = names.flatMap((s, j) => (s && b.has(s) ? [j] : []));
      }
    }
    if (!places.length) return;
    places.sort((a, b) => Math.abs((reach[a] + lengths[a] / 2) / wide - here) - Math.abs((reach[b] + lengths[b] / 2) / wide - here));
    if (places.length > 1) sure = 1 / places.length + 0.15;
    found.push({ i, j: places[0], sure });
  });

  const spread = 0.05 + 1.5 / m;
  const stop = /[.،؛:؟!»}\]]/.test(tokens[at][0]);
  let best = 0;
  let top = -Infinity;
  for (let j = 0; j <= m; j++) {
    const off = (reach[j] / wide - upTo[at] / total) / spread;
    let score = -off * off * 0.35;
    for (const f of found) {
      const right = f.i < at === f.j < j;
      // a word far from the edge says less about where exactly the edge is
      score += (right ? 1 : -1) * f.sure * (Math.abs(f.i - at) < 4 ? 1.2 : 0.7);
    }
    const before = words[j - 1] ?? "";
    if (/[,.;:?!][”’)]*$/.test(before)) score += stop ? 1.6 : 0.5;
    else if (EMPTY.has(letters(before)) && !/^(it|him|her|them|me|you|us)$/.test(letters(before))) score -= 0.8;
    if (words[j]?.startsWith("ﷺ")) score -= 1.5;
    if (!j || j === m) score -= 1.5; // neither side should be left without its English
    if (score > top) [top, best] = [score, j];
  }
  return best;
}
