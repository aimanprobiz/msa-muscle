import type { Analysis, Words } from "./words";
import { bare, tokenize } from "./arabic";

/**
 * PDFs often hold Arabic text with small damage: false gaps inside words, and لا or الم with their letters swapped.
 * The dictionary shows which spelling was meant.
 */

export interface Checked {
  text: string;
  words: number;
  /** words the dictionary doesn't know, after repair */
  unknown: string[];
}

/** Every word costs at least this, so that two real words are never glued together to save one. */
const UNKNOWN = 22;
const PER_LETTER = 4;

const HAMZA = /[أإآؤئ]/g;

/** Readings that need another spelling or rare endings are less likely. */
function odd(w: string, a: Analysis): number {
  let c = 0;
  if (a.spvar) c += (w.match(HAMZA)?.length ?? 0) > (bare(a.diac).match(HAMZA)?.length ?? 0) ? 16 : 2;
  if (a.enc0 && a.enc0 !== "0") c += 2;
  if (a.prc3 && a.prc3 !== "0") c += 6;
  if (a.num === "d") c += 2;
  return c;
}

export class Repair {
  private costs = new Map<string, number>();
  constructor(private words: Words) {}

  /** How unlikely a word is: rare words cost more, and unknown ones the most. */
  cost(raw: string): number {
    const w = bare(raw);
    let c = this.costs.get(w);
    if (c === undefined) {
      c = UNKNOWN;
      if (w === "و") c = 9;
      else if (w.length > 1) for (const a of this.words.analyze(w)) if ((!a.spvar || w.length > 2) && !(a.prc3 === ">a_ques" && w[0] !== "أ")) c = Math.min(c, 2 + Math.min(-a.logp, 18) + odd(w, a));
      if (c === UNKNOWN) c += PER_LETTER * w.length;
      this.costs.set(w, c);
    }
    return c;
  }

  /** An unknown word may have لا written as ال, or ال swapped with the letter after it. */
  private swapped(w: string): string {
    if (this.cost(w) < UNKNOWN) return w;
    const tries = new Set<string>();
    const vary = (s: string) => {
      for (const [bad, good] of [["اإل", "الإ"], ["األ", "الأ"], ["اآل", "الآ"], ["اال", "الا"]]) if (s.includes(bad)) tries.add(s.replace(bad, good));
      const joined = /^([وفبك]?)ا([جحخم])ل/.exec(s); // املسلم for المسلم
      if (joined) tries.add(s.replace(joined[0], `${joined[1]}ال${joined[2]}`));
      const lil = /^([وف]?)ل([جحخم])ل/.exec(s);
      if (lil) tries.add(s.replace(lil[0], `${lil[1]}لل${lil[2]}`));
      for (let i = s.indexOf("ا"); i >= 0; i = s.indexOf("ا", i + 1)) if (s[i + 1] === "ل") tries.add(`${s.slice(0, i)}لا${s.slice(i + 2)}`);
    };
    vary(w);
    [...tries].forEach(vary);
    let best = w, low = UNKNOWN;
    for (const t of tries) if (this.cost(t) < low) [best, low] = [t, this.cost(t)];
    return best;
  }

  /** Join pieces of words that were cut apart, choosing the likeliest reading of the line. */
  private joined(ws: string[], join: number): number[] {
    const low = [0], from = [0];
    for (let end = 1; end <= ws.length; end++) {
      low[end] = Infinity;
      let s = "";
      for (let start = end - 1; start >= Math.max(0, end - 6); start--) {
        s = ws[start] + s;
        const c = low[start] + this.cost(s) + join * (end - start - 1);
        if (c < low[end]) [low[end], from[end]] = [c, start];
      }
    }
    const cuts: number[] = [];
    for (let e = ws.length; e > 0; e = from[e]) cuts.push(from[e]);
    return cuts.reverse();
  }

  /** `whole` says that the gaps between words can be trusted, as in a scan that was just read. */
  check(paras: string[], whole = false): Checked {
    const lines = paras.map((p) => {
      const toks = tokenize(p);
      return { p, toks, ws: toks.map((t) => this.swapped(t.src)) };
    });
    const all = lines.flatMap((l) => l.ws);
    const strange = all.filter((w) => this.cost(w) >= UNKNOWN).length;
    const cut = !whole && strange > 0.05 * all.length;
    const join = strange > 0.3 * all.length ? 0 : 4; // in a page with little damage most gaps are real
    const out: string[] = [];
    let words = 0;
    const unknown = new Set<string>();
    for (const { p, toks, ws } of lines) {
      if (!toks.length) {
        out.push(p);
        continue;
      }
      let text = "";
      const add = (list: string[], at: number) => {
        const w = this.swapped(list.join(""));
        text += (list.length === 1 && toks[at].quran?.shown) || w;
        words++;
        if (this.cost(w) >= UNKNOWN && w.length > 1) unknown.add(w);
      };
      // only plain gaps may be false: a comma or number between two pieces keeps them apart
      for (let i = 0; i < ws.length; ) {
        let j = i + 1;
        while (j < ws.length && /^ +$/.test(toks[j].pre)) j++;
        const run = ws.slice(i, j);
        const cuts = cut ? this.joined(run, join) : run.map((_, k) => k);
        cuts.forEach((c, k) => {
          text += k ? " " : toks[i].pre;
          add(run.slice(c, cuts[k + 1]), i + c);
        });
        i = j;
      }
      out.push(text + (toks[toks.length - 1].post ?? ""));
    }
    return { text: out.join("\n"), words, unknown: [...unknown] };
  }
}
