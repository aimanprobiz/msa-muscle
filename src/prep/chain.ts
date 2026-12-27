import type { Entry, Piece, Step } from "../book";
import { bare, HARAKAT, letters, SHADDA, tidy, write } from "./arabic";
import { lemmaText } from "./words";

/** The steps from the root letters to the word on the page. The Python twin is prepare/chain.py. */

const ADDS: Record<number, string> = {
  1: "Form I: only the root letters, with vowels", 2: "Form II: double the middle letter", 3: "Form III: add ا after the first letter",
  4: "Form IV: add أَ in front", 5: "Form V: add تَ in front and double the middle letter",
  6: "Form VI: add تَ in front and ا after the first letter", 7: "Form VII: add اِنْ in front",
  8: "Form VIII: add اِ in front and تَ after the first letter", 9: "Form IX: add اِ in front and double the last letter",
  10: "Form X: add اِسْتَ in front", 11: "a verb with four root letters",
};
const WAZN: Record<number, string> = {
  2: "فَعَّلَ", 3: "فَاعَلَ", 4: "أَفْعَلَ", 5: "تَفَعَّلَ", 6: "تَفَاعَلَ", 7: "اِنْفَعَلَ", 8: "اِفْتَعَلَ", 9: "اِفْعَلَّ", 10: "اِسْتَفْعَلَ", 11: "فَعْلَلَ",
};
const WHO: Record<string, string> = {
  "3ms": "he", "3fs": "she or it", "3md": "both of them", "3fd": "both of them", "3mp": "they", "3fp": "they, women",
  "2ms": "you", "2fs": "you, a woman", "2mp": "you all", "1us": "I", "1up": "we",
};
const MOOD = { nasb: "with the light ending (نصب)", jazm: "with the lightest ending (جزم)" };
const NAMES: Record<string, string> = {
  "الـ": "the", "ه": "his, him or it", "ها": "her or it", "ي": "my or me", "هُم": "their or them", "نا": "our or us", "هُما": "their or them, for two",
};
const HAMZA = "أإؤئآء";
// noun patterns that belong to a verb form, so the steps can pass through that verb
const FORM_OF: Record<string, number> = {
  "إِفْعَالَة": 4, "إِفْعَال": 4, "مُفْعِل": 4, "مُفْعَل": 4, "مُفَعَّل": 2, "مُفَعِّل": 2, "مُفَاعِل": 3, "مُفَاعَل": 3, "مُتَفَعِّل": 5, "مُتَفَاعِل": 6,
  "مُنْفَعِل": 7, "مُنْفَعَل": 7, "مُفْتَعِل": 8, "مُفْتَعَل": 8, "مُسْتَفْعِل": 10, "مُسْتَفْعَل": 10,
};
const BUILT = ["noun", "adjective", "comparative", "zarf", "masdar", "ism-fail", "ism-maful", "broken-plural", "number", "adverb"];
type Note = [text: string, note: string];
type Draft = Entry & { chain?: Note[] | null };

const isHamza = (c: string) => HAMZA.includes(c);
const seat = (c: string) => (isHamza(c) ? "ء" : c);
const weak = (c: string) => c === "و" || c === "ي";

/** Write each loose hamza on the seat its neighbours ask for. */
const seatHamza = (s: string) =>
  s.replace(/((?:[ء-ي][\u064b-\u0652]*)?)ء([\u064b-\u0652]?)(?=[ء-ي])/g, (_, before: string, own: string) => {
    if ((before + own).includes("\u0650") || before.endsWith("ي\u0652")) return `${before}ئ${own}`;
    if ((before + own).includes("\u064f")) return `${before}ؤ${own}`;
    if (before.endsWith("ا") || (before.endsWith("\u0652") && !own) || !before) return `${before}ء${own}`;
    return `${before}أ${own}`;
  });

const plain = (s: string) =>
  tidy(s).replace(/[\u0652\u0670]/g, "").replaceAll("ءا", "آ").replaceAll("أَا", "آ").replace(/^(ا\u0650?|إ\u0650)(?=.[^\u064e-\u0651])/, "ا");

function same(a: string, b: string): boolean {
  const key = (s: string) =>
    plain(s).replaceAll("آ", "ءا").replace(/[أإؤئآء]/g, "ء").replace(/\u064e(?=[اىة])|\u0650(?=ي)|\u064f(?=و)/g, "");
  return key(a) === key(b);
}

/** Put the root letters into a pattern, before any letter changes. */
function fill(wazn: string, root: string[]): [shape: string, places: number[], whole: boolean] {
  let out = "", i = -1, lams = 0;
  const places: number[] = [];
  for (const c of wazn) {
    if (!HARAKAT.includes(c)) i++;
    const k = c === "ف" ? 0 : c === "ع" ? 1 : c === "ل" ? 2 + lams++ : -1;
    if (k < 0) out += c;
    else {
      out += seat(root[Math.min(k, root.length - 1)]);
      places.push(i);
    }
  }
  const first = /^ء([\u064e\u064f\u0650\u0652]?)/.exec(out);
  if (first) out = (first[1] === "\u0650" ? "إ" : "أ") + out.slice(1);
  return [tidy(seatHamza(out)), places, ["ف", "ع", "ل"].every((c) => wazn.includes(c))];
}

/** Where the root letters sit in a word, and which letters took the place of a weak one. */
function find(text: string, root: string[], lo = 0, hi?: number): [found: number[], changed: number[]] {
  const parts = letters(text);
  const ls = parts.map(([c]) => (c === "آ" ? "ءا" : seat(c)));
  const end = hi ?? ls.length;
  const want = root.map(seat);
  let best: (number | null)[] | undefined, low = [Infinity, 0];
  const walk = (k: number, i: number, at: (number | null)[]) => {
    if (k === want.length) {
      const used = at.filter((x) => x !== null);
      if (!used.length) return;
      const cost = [10 * (at.length - used.length) + used[used.length - 1] - used[0], -used[0]];
      if (cost[0] < low[0] || (cost[0] === low[0] && cost[1] < low[1])) [low, best] = [cost, at];
      return;
    }
    for (let j = i; j < end; j++) if (ls[j].includes(want[k])) walk(k + 1, j + 1, [...at, j]);
    const last = at[at.length - 1];
    if (k && want[k] === want[k - 1] && last !== null && parts[last][1].has(SHADDA)) walk(k + 1, i, [...at, last]);
    if ("ويءه".includes(want[k])) walk(k + 1, i, [...at, null]);
  };
  walk(0, lo, []);
  if (!best) return [[], []];
  const at = best, changed: number[] = [];
  const there = (xs: (number | null)[]) => xs.filter((x) => x !== null);
  at.forEach((x, k) => {
    if (x !== null) return;
    const before = Math.max(lo - 1, ...there(at.slice(0, k)), ...changed);
    const after = Math.min(end, ...there(at.slice(k + 1)));
    let spots: number[] = [];
    if (k === 0) spots = after - 1 > lo ? [after - 1] : []; // only right before the next root letter, and never the first letter
    else for (let j = before + 1; j < after; j++) spots.push(j);
    spots = spots.filter((j) => "اىويءت".includes(ls[j][ls[j].length - 1]));
    if (spots.length > 1 && ls[spots[0]] === "ا" && ls[spots[1]] === "ء") spots = spots.slice(1);
    changed.push(...spots.slice(0, 1));
  });
  return [[...new Set(there(at))].sort((a, b) => a - b), changed];
}

function change(root: string[]): string {
  const [f, a, l] = root;
  if (root.length === 3) {
    if (weak(l) && (weak(a) || weak(f))) return "لفيف: a weak letter changes";
    if (weak(l)) return `ناقص: the weak last letter ${l} changes`;
    if (weak(a)) return `أجوف: the weak middle letter ${a} changes`;
    if (a === l) return "مضاعف: the two matching letters join";
    if (weak(f)) return `مثال: the weak first letter ${f} changes`;
    if (root.some(isHamza)) return "مهموز: the hamza changes";
  }
  return "a letter changes to make it easier to say";
}

function add(steps: Step[], root: string[], raw: string, note: string) {
  const text = tidy(raw);
  const last = steps[steps.length - 1];
  if (steps.length > 1 && plain(last[0]) === plain(text)) return;
  const [found, changed] = find(text, root);
  if (note.includes(" changes")) {
    if (text.includes("آ")) note = `${note.split(":")[0]}: the two sounds join and are written آ`;
    else if (changed.length === 1) note = note.replaceAll(" changes", ` becomes ${letters(text)[changed[0]][0]}`);
  }
  if (steps.length > 1 && root.length === 3 && found.length + changed.length < last[2].length + last[3].length) {
    const has = letters(text).map(([c]) => c);
    const gone = root.find((c) => weak(c) && !has.includes(c));
    if (gone && !note.includes("join")) note = note.includes(" changes") ? note.replaceAll(" changes", " drops") : `${note}, and the weak ${gone} drops`;
  }
  steps.push([text, note, found, changed]);
}

/** Add a pattern step, and a second one when the letters change. */
function build(steps: Step[], root: string[], wazn: string, real: string, note: string) {
  const [shape, places, whole] = fill(wazn, root);
  if (whole && same(shape, real)) add(steps, root, real, note);
  else if (whole) {
    steps.push([shape, note, places, []]);
    add(steps, root, real, change(root));
  } else add(steps, root, real, `${note}. One weak root letter drops`);
}

/** Read the pattern off a word whose root letters all show. */
function patternOf(text: string, root: string[]): string | undefined {
  const [at, changed] = find(text, root);
  if (changed.length || at.length !== root.length) return undefined;
  const ls = letters(text);
  at.slice(0, 4).forEach((x, k) => (ls[x][0] = "فعلل"[k]));
  return tidy(write(ls));
}

/** How alike two spellings are, counted the way Python's difflib does. */
function alike(a: string, b: string): number {
  const match = (alo: number, ahi: number, blo: number, bhi: number): number => {
    let size = 0, x = alo, y = blo;
    for (let i = alo; i < ahi; i++) {
      for (let j = blo; j < bhi; j++) {
        let n = 0;
        while (i + n < ahi && j + n < bhi && a[i + n] === b[j + n]) n++;
        if (n > size) [size, x, y] = [n, i, j];
      }
    }
    return size && size + match(alo, x, blo, y) + match(x + size, ahi, y + size, bhi);
  };
  return a.length + b.length ? (2 * match(0, a.length, 0, b.length)) / (a.length + b.length) : 1;
}

interface Core {
  text: string;
  lo: number;
  hi: number;
  /** ends in a ت that is written ة when nothing is joined */
  tied: boolean;
}

/** The word without the pieces joined to it, and where it starts and ends. */
function coreOf(word: string, before: Piece[], after: Piece[]): Core {
  const ls = letters(word);
  const pieces = before.map(([p]) => bare(p));
  let lo = pieces.join("").length;
  const at = bare(word).indexOf("لل");
  if (pieces.includes("ال") && pieces.includes("ل") && (at === 0 || at === 1)) lo--;
  const hi = ls.length - after.reduce((n, [p]) => n + bare(p).length, 0);
  const part = ls.slice(lo, Math.max(lo, hi));
  if (!part.length) return { text: word, lo: 0, hi: ls.length, tied: false };
  if (pieces.includes("ال")) part[0][1].delete(SHADDA);
  return { text: tidy(write(part)), lo, hi, tied: after.length > 0 && part[part.length - 1][0] === "ت" };
}

const key = (s: string) => bare(s).replace(/^[إأ]/, "ا");
const ends = (s: string, list: string[]) => list.some((x) => s.endsWith(x));

export class Chains {
  private verbs: Map<string, string>;
  private byLemma: Map<string, string>;
  private told: Map<string, string[]>;
  private bases: Set<string>;

  constructor(verbs: string, byLemma: string, told: string, bases: string[]) {
    const pairs = (text: string) =>
      new Map(text.split("\n").map((l) => [l.slice(0, l.lastIndexOf("|")), l.slice(l.lastIndexOf("|") + 1)] as const));
    this.verbs = pairs(verbs);
    this.byLemma = pairs(byLemma);
    this.told = new Map(told.split("\n").map((l) => [l.slice(0, l.indexOf("\t")), l.split("\t").slice(1)]));
    this.bases = new Set(bases);
  }

  /** A "he" form of a verb. With two spellings, take the one closest to the word in the text. */
  private he(lex: string, which: "past" | "pastPassive" | "present" | "presentPassive", like = ""): string | undefined {
    const found = this.told.get(lex)?.[["past", "pastPassive", "present", "presentPassive"].indexOf(which)];
    if (!found) return undefined;
    let best: string | undefined, top = -1;
    for (const f of found.split(" ")) {
      const r = alike(f, like);
      if (r > top) [best, top] = [f, r];
    }
    return best;
  }

  /** root, then the pattern, then the basic verb */
  private verb(steps: Step[], root: string[], form: number | undefined, known?: string, lemma?: string): string | undefined {
    const lex = known ?? this.verbs.get(`${root.join(".")}|${form ?? ""}`);
    if (!lex) return undefined;
    const past = this.he(lex, "past", lemma) ?? lemma ?? lemmaText(lex, "verb");
    let wazn = form && form !== 1 ? WAZN[form] : undefined;
    if (!wazn) {
      const ls = letters(past);
      let mid = ls.length === 3 ? ["\u0650", "\u064f"].find((v) => ls[1][1].has(v)) : undefined;
      // like خَافَ يَخَافُ, from خَوِفَ
      if (root.length === 3 && weak(root[1]) && ls[1][0] === "ا" && this.he(lex, "present")?.includes("ا")) mid = "\u0650";
      wazn = `فَع${mid ?? "\u064e"}لَ`;
    }
    build(steps, root, wazn, past, `${(form && ADDS[form]) || "basic verb"} (${wazn})`);
    return lex;
  }

  private verbSteps(steps: Step[], e: Draft, root: string[], text: string, joined: boolean) {
    const known = this.byLemma.get(`${root.join(".")}|${plain(e.lemma!)}`);
    const lex = this.verb(steps, root, e.form ?? 1, known, e.lemma);
    const who = WHO[e.who ?? ""] ?? "";
    if (joined && text.endsWith("و")) text += "ا";
    if (!lex) return add(steps, root, text, `${e.kind}, “${who}”`);
    if (e.passive) add(steps, root, this.he(lex, "pastPassive") ?? e.lemma!, "passive: the doer isn't named");
    if (e.kind !== "past") {
      const now = this.he(lex, e.passive ? "presentPassive" : "present", text);
      if (now) add(steps, root, now, "present tense, “he”");
    }
    if (e.kind === "command") return add(steps, root, text, "command: take off the front of the present and its last vowel");
    const strip = (s: string) => s.replace(/[\u064e-\u0650\u0652]$/, "");
    if (e.mood && strip(steps[steps.length - 1][0]) === strip(text)) add(steps, root, text, MOOD[e.mood]);
    else add(steps, root, text, `the “${who}” form${e.mood ? `, ${MOOD[e.mood]}` : ""}`);
  }

  private nounSteps(steps: Step[], e: Draft, root: string[], text: string) {
    const lemma = e.lemma!, kind = e.kind;
    let wazn = e.wazn;
    const form = e.form ?? FORM_OF[wazn ?? ""];
    if (e.rebuilt) return void this.verb(steps, root, form); // the lemma is the verb, and the dictionary lacks the word itself
    if (form && (form !== 1 || kind === "masdar" || kind === "ism-maful" || (kind === "ism-fail" && !lemma.endsWith("ة")))) this.verb(steps, root, form);
    if (kind === "broken-plural") {
      const one = patternOf(lemma, root);
      add(steps, root, lemma, `the singular${one ? `, pattern ${one}` : ""}`);
      return build(steps, root, wazn ?? "", text.replace(/(\u064bا?|[\u064c-\u0650])$/, ""), `broken plural pattern ${wazn ?? ""}`);
    }
    const end = ["ِيَّة", "ِيّ"].find((x) => lemma.endsWith(x));
    if (end) {
      const stem = lemma.slice(0, -end.length);
      const base = [stem, ...(wazn?.startsWith("فَعِيل") ? [`${stem}َة`] : [])].find((b) => this.bases.has(plain(b.replace(/ئ|ؤ|أ$/g, "ء"))));
      if (base) {
        const written = base.replace(/(?<=.)[ئؤ]$/, "ء");
        const one = patternOf(written, root);
        add(steps, root, written, `the word it comes from${one ? `, pattern ${one}` : ""}`);
        return add(steps, root, lemma, end === "ِيّ" ? "add يّ to make it an adjective" : "add يَّة to make a new noun from it");
      }
    }
    wazn ||= patternOf(lemma, root);
    if (!wazn) return;
    const name = { masdar: "masdar (the name of the action), ", "ism-fail": "اسم فاعل (the doer), ", "ism-maful": "اسم مفعول (what it is done to), " }[kind ?? ""] ?? "";
    build(steps, root, wazn, lemma, `${name}pattern ${wazn}`);
  }

  steps(e: Draft, spelled: string): Step[] {
    const { root, kind = "", before = [], after = [] } = e;
    const verb = ["past", "present", "command"].includes(kind);
    if (!root?.length || !e.lemma || !(verb || BUILT.includes(kind))) return [];
    const word = tidy(spelled);
    const core = coreOf(word, before, after);
    const steps: Step[] = [[root.join(" "), "the root letters", [], []]];
    if (e.chain) e.chain.forEach(([text, note]) => add(steps, root, text, note)); // a path written by hand
    else if (verb) this.verbSteps(steps, e, root, core.text, after.length > 0);
    else this.nounSteps(steps, e, root, core.text);
    if (steps.length === 1) return [];
    if (!verb) ending(steps, e, root, core);
    return join(steps, root, word, [...before, ...after], core);
  }
}

/** Feminine, pair and plural endings. */
function ending(steps: Step[], e: Draft, root: string[], core: Core) {
  const was = key(steps[steps.length - 1][0]);
  let now = key(core.text);
  if (core.tied && !now.endsWith("ات")) now = `${now.slice(0, -1)}ة`;
  if (now === was || now === `${was}ا`) return;
  let note = "another form of the word";
  if (e.kind === "broken-plural") note = "another form of the word";
  else if (e.num === "d") {
    note = /ت(ين|ان)$/.test(now) && !ends(was, ["ة", "ت"]) ? "add ة for the feminine and make it a pair" : "make it a pair";
  } else if (e.num === "p" || ends(now, ["ين", "ون", "ات"])) note = "add the plural ending";
  else if (now.endsWith("ة")) note = "add ة for the feminine";
  add(steps, root, core.text, note);
}

function join(steps: Step[], root: string[], word: string, pieces: Piece[], core: Core): Step[] {
  const [found, changed] = find(word, root, core.lo, core.hi);
  const last = steps[steps.length - 1];
  if (last[0] === word) steps[steps.length - 1] = [word, last[1], found, changed];
  else if (pieces.length) steps.push([word, `join ${pieces.map(([p, m]) => `${p} (${NAMES[p] ?? m})`).join(" and ")}`, found, changed]);
  else if (plain(last[0]) === plain(word)) steps[steps.length - 1] = [word, last[1], found, changed];
  else steps.push([word, "the ending it takes in this sentence", found, changed]);
  return steps;
}
