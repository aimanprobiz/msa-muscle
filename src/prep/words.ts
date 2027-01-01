import type { Entry, Piece } from "../book";
import { bare, HARAKAT, letters, loose, pretty, reading, SHADDA, STOP, tidy, write } from "./arabic";
import { Chains } from "./chain";

/** The word file written by prepare/compact.py, and the choice of the reading that fits the vowels. */

type Affix = [cat: number, diac: string, combo: number];
interface Head {
  prefixes: Record<string, Affix[]>;
  suffixes: Record<string, Affix[]>;
  combos: string[][];
  patterns: string[];
  ab: Record<number, number[]>;
  bc: Record<number, number[]>;
  ac: Record<number, number[]>;
  bases: string[];
  glosses: Record<string, string>;
  lemmas: Record<string, Partial<Entry>>;
  words: Record<string, Record<string, unknown>>;
}

export interface Analysis {
  diac: string;
  stem: string;
  lex: string;
  root: string;
  pattern: string;
  gloss: string;
  logp: number;
  spvar: boolean;
  pos: string; per: string; gen: string; num: string; formNum: string; asp: string; vox: string; mod: string; cas: string;
  prc3: string; prc2: string; prc1: string; prc0: string; enc0: string;
}

// places in a combo row, see FEATS in compact.py
const POS = 0, PER = 1, GEN = 2, FORM_GEN = 3, NUM = 4, FORM_NUM = 5, ASP = 6, VOX = 7, MOD = 8, CAS = 9, PRC3 = 10, PRC2 = 11, PRC1 = 12, PRC0 = 13, ENC0 = 14;

/** One spelling for patterns: shadda before the vowel, no fatha before alif. */
const norm = (p: string) => p.replace(/([\u064e\u064f\u0650])\u0651/g, "\u0651$1").replaceAll("\u064eا", "ا");
const table = (d: Record<string, number>) => new Map(Object.entries(d).map(([k, v]) => [norm(k), v]));

const FORMS = table({
  "1َ2َ3": 1, "1َ2ِ3": 1, "1َ2ُ3": 1, "1َ2َّ3": 2, "1َا2َ3": 3, "أَ1ْ2َ3": 4, "تَ1َ2َّ3": 5, "تَ1َا2َ3": 6,
  "ٱِنْ1َ2َ3": 7, "ٱِ1ْتَ2َ3": 8, "ٱِ1ْ2َ3ّ": 9, "ٱِسْتَ1ْ2َ3": 10, "تَ1َ2ّ3": 5,
});
const MASDAR = table({
  "تَ1ْ2ِي3": 2, "تَ1ْ2ِ3+َة": 2, "مُ1َا2َ3+َة": 3, "إِ1ْ2َا3": 4, "تَ1َ2ُّ3": 5, "تَ1َا2ُ3": 6, "ٱِنْ1ِ2َا3": 7,
  "ٱِ1ْتِ2َا3": 8, "ٱِسْتِ1ْ2َا3": 10, "إِ1َا3+َة": 4, "ٱِسْتِ1َا3+َة": 10,
});
const ACTIVE = table({
  "1َا2ِ3": 1, "مُ1َ2ِّ3": 2, "مُ1َا2ِ3": 3, "مُ1ْ2ِ3": 4, "مُتَ1َ2ِّ3": 5, "مُتَ1َا2ِ3": 6, "مُنْ1َ2ِ3": 7, "مُ1ْتَ2ِ3": 8, "مُسْتَ1ْ2ِ3": 10,
});
const PASSIVE = table({ "مَ1ْ2ُو3": 1, "مُ1َ2َّ3": 2, "مُ1َا2َ3": 3, "مُ1ْ2َ3": 4, "مُ1ْتَ2َ3": 8, "مُسْتَ1ْ2َ3": 10 });

const PRC: Record<string, Piece> = {
  wa_conj: ["وَ", "and"], wa_sub: ["وَ", "while"], wa_prep: ["وَ", "and"], fa_conj: ["فَ", "so, then"], fa_rc: ["فَ", "then"],
  fa_sub: ["فَ", "so that"], bi_prep: ["بِ", "with, by, in"], bi_part: ["بِ", "with, by"], li_prep: ["لِ", "for, to"],
  la_prep: ["لَ", "for, to"], li_jus: ["لِ", "let"], li_sub: ["لِ", "in order to"], la_rc: ["لَ", "would"], la_emph: ["لَ", "indeed"],
  ka_prep: ["كَ", "like"], ta_prep: ["تَ", "by (oath)"], sa_fut: ["سَ", "will"], Aa_prt: ["أَ", "question"], Al_det: ["الـ", "the"],
};
const ENC: Record<string, Piece> = {
  "1s": ["ي", "me, my"], "1p": ["نا", "us, our"], "2ms": ["كَ", "you, your"], "2fs": ["كِ", "you, your"], "2d": ["كُما", "you two"],
  "2mp": ["كُم", "you all"], "2fp": ["كُنَّ", "you all"], "3ms": ["ه", "him, his, it"], "3fs": ["ها", "her, it"],
  "3d": ["هُما", "both of them"], "3mp": ["هُم", "them, their"], "3fp": ["هُنَّ", "them, their"],
};
const KIND: Record<string, string> = {
  prep: "harf-jarr", conj: "harf", conj_sub: "harf", part_neg: "harf-negation", part_voc: "harf", part_verb: "harf",
  part_interrog: "harf", part_focus: "harf", part_restrict: "harf", part_fut: "harf", part: "harf", part_det: "harf",
  part_connect: "harf", verb_pseudo: "harf-nasb", interj: "harf", pron: "pronoun", pron_dem: "ism-ishara", pron_rel: "ism-mawsul",
  pron_interrog: "question-word", adv_interrog: "question-word", adv_rel: "adverb", pron_exclam: "question-word", adv: "adverb",
  noun_prop: "name", noun_num: "number", adj_num: "number", digit: "number", adj_comp: "comparative", noun_quant: "noun",
  abbrev: "noun", verb_nom: "noun", adj: "adjective", noun: "noun",
};
const ZARF = ["قَبْل", "بَعْد", "بَيْن", "حَوْل", "لَدَى", "مَع", "مُنْذُ", "حِين", "عَقِب", "عِنْد", "تَحْت", "فَوْق"];
const KANA = ["كَانَ", "أَصْبَحَ", "لَيْسَ", "ظَلَّ", "بَاتَ", "صَارَ"];

export function wazn(p: string): string {
  p = p.replace(/-.*$/, "").replaceAll("1", "ف").replaceAll("2", "ع").replace(/[34]/g, "ل");
  p = p.replace(/ّ(?![\u064e\u064f\u0650])(?=.)/g, "َّ");
  return tidy(pretty(p).replace(/([\u064e\u064f\u0650])(ّ?)\1/g, "$1$2"));
}

export function lemmaText(lex: string, pos: string): string {
  const s = pretty(lex.replace(/[-_]\d+$/, ""));
  const vowels = "ىايو" + HARAKAT.replace(SHADDA, "");
  return pos === "verb" && s && !vowels.includes(s[s.length - 1]) ? s + "َ" : s;
}

function gloss(s: string): string {
  const parts = s.split(/[;,/]/).map((g) => g.replaceAll("_", " ").trim());
  return [...new Set(parts)].filter((g) => g && g !== "NO ANALYSIS").slice(0, 4).join(", ");
}

/** [inner mismatches, ending mismatch, letters where one has a vowel and the other a sukun and that often says nothing] */
function vowelScore(word: string, diac: string): [number, number, number] {
  const a = letters(word), b = letters(reading(diac));
  if (a.length !== b.length || !a.length) return [9, 1, 0];
  const vowels = (m: Set<string>) => [...m].filter((c) => c !== "\u0652" && c !== "\u0670");
  const only = (m: Set<string>) => vowels(m).filter((c) => c !== SHADDA).sort().join("");
  let bad = 0, slips = 0;
  for (let i = 0; i < a.length - 1; i++) {
    const [ca, x] = a[i], [cb, y] = b[i];
    if (loose(ca) !== loose(cb)) return [9, 1, 0];
    // ال and long vowels are written with or without marks: not evidence
    if (!y.size && !vowels(x).length) continue;
    const afterAl = i > 1 && ["ال", "لل"].includes(a[i - 2][0] + a[i - 1][0]);
    if (x.has(SHADDA) !== y.has(SHADDA) && i > 0 && !afterAl) bad++;
    const vx = only(x), vy = only(y);
    if (vx && vy) bad += Number(vx !== vy);
    else if (Boolean(vx) !== Boolean(vy) && !"اويىل".includes(cb) && !"اويىل".includes(ca)) bad++;
    else if (((vx && y.has("\u0652")) || (vy && x.has("\u0652"))) && !(i > 0 && "ال".includes(a[i - 1][0]))) slips++; // خَلَقَ is not خَلْقَ
  }
  const [p, q] = [a[a.length - 1][1], b[b.length - 1][1]];
  if ((p.has("\u0652") && vowels(q).length) || (q.has("\u0652") && vowels(p).length)) slips++; // فَعَلْتَ is not فَعَلَتْ
  const x = vowels(a[a.length - 1][1]).sort().join(""), y = vowels(b[b.length - 1][1]).sort().join("");
  return [bad, Number(Boolean(x) && Boolean(y) && x !== y), slips];
}

/** Add a vowel the model left off a doubled letter, taken from the dictionary. */
function fill(w: string, diac: string): string {
  const a = letters(w), b = letters(reading(diac));
  if (a.length !== b.length) return w;
  a.slice(0, -1).forEach(([, x], i) => {
    if (x.size === 1 && x.has(SHADDA) && b[i][1].has(SHADDA)) b[i][1].forEach((m) => x.add(m));
  });
  return write(a);
}

/** Put the sound of ال and small joins in book spelling, as the dictionary's own code does. */
const rewrite = (d: string) =>
  d.replace(/#\+*([تثدذرزسشصضطظلن])/g, "$1ّ").replace(/#\+*/g, "").replace(/ا\+?َ([ةت])/g, "ا$1").replaceAll("ٱ", "ا")
    .replaceAll("+", "").replace(/ّ+/g, "ّ");

const none = (v: string) => v === "0" || v === "na" || v === "";
const FATHA = /\u064e\u0651?$|\u0651\u064e$/;

/** He did it: a past verb with nothing in front but "and" or "so". */
const heDid = (a: Analysis) =>
  a.pos === "verb" && a.asp === "p" && a.vox === "a" && a.per + a.gen + a.num === "3ms" && none(a.prc0) && none(a.prc1) && (none(a.prc2) || a.prc2.endsWith("_conj")) && none(a.prc3);

/**
 * Whether a reading gives way to a past verb that is spelled the same, as ذَهَبَ is gold and he went.
 * "never": it can't end in this fatha at all. "close": it could, but only as the first half of an "of" pair.
 */
function yields(a: Analysis, word: string): "never" | "close" | undefined {
  if (a.pos === "abbrev") return "never";
  if (none(a.enc0) && FATHA.test(word) && a.diac.endsWith("\u0652") && !a.diac.endsWith("مِنْ")) return "never";
  if (a.pos === "verb") return a.mod === "j" && !none(a.enc0) ? "never" : undefined;
  // colours and the like (أَفْعَل) end in a plain fatha on their own, and رَبَّ is the Lord
  if (!["noun", "adj"].includes(a.pos) || !"au".includes(a.cas) || !none(a.prc0) || !none(a.prc1) || norm(a.pattern).startsWith("أَ1ْ2") || a.stem === "رَبّ") return undefined;
  if (none(a.enc0)) return FATHA.test(word) ? "close" : undefined;
  // with "his" or "her" the noun stands well by itself, and مَالَهُ or حَقَّهُ is mostly the noun
  return /ا|\u0651/.test(a.stem) ? undefined : "close";
}
/** How much better a noun may score and still give way. Scores of one spelling are often equal. */
const CLOSE = 0.6;

const NORMAL: Record<string, string> = { "إ": "ا", "أ": "ا", "آ": "ا", "ى": "ي", "ة": "ه" };

export interface Explained {
  word: string;
  entry?: Entry;
  analysis?: Analysis;
  /** the dictionary has no reading with these vowels */
  doubt: boolean;
}

export class Words {
  private head: Head;
  private glosses: string[];
  private stems = new Map<string, number>();
  private lines: string;
  private maxPre = 0;
  private maxSuf = 0;
  private sets: Record<"ab" | "bc" | "ac", Map<number, Set<number>>>;
  private seen = new Map<string, Explained>();
  private chains: Chains;

  constructor(text: string) {
    const [head, glosses, stems, verbs, byLemma, told] = text.split("\u0001");
    this.head = JSON.parse(head);
    this.glosses = glosses.split("\n");
    this.lines = stems;
    for (let at = 0; at < stems.length; ) {
      const tab = stems.indexOf("\t", at);
      this.stems.set(stems.slice(at, tab), tab + 1);
      const end = stems.indexOf("\n", tab);
      at = end < 0 ? stems.length : end + 1;
    }
    const sets = (d: Record<number, number[]>) => new Map(Object.entries(d).map(([k, v]) => [Number(k), new Set(v)]));
    this.sets = { ab: sets(this.head.ab), bc: sets(this.head.bc), ac: sets(this.head.ac) };
    for (const p in this.head.prefixes) this.maxPre = Math.max(this.maxPre, p.length);
    for (const s in this.head.suffixes) this.maxSuf = Math.max(this.maxSuf, s.length);
    this.chains = new Chains(verbs, byLemma, told, this.head.bases);
  }

  analyze(word: string): Analysis[] {
    const { prefixes, suffixes, combos, patterns } = this.head;
    const { ab, bc, ac } = this.sets;
    const normal = [...word].map((c) => NORMAL[c] ?? c).join("");
    const out: Analysis[] = [];
    const w = normal.length;
    for (let p = 0; p <= Math.min(this.maxPre, w - 1); p++) {
      const pres = prefixes[normal.slice(0, p)];
      if (!pres) continue;
      for (let s = Math.max(1, w - p - this.maxSuf); s <= w - p; s++) {
        const sufs = suffixes[normal.slice(p + s)];
        const at = this.stems.get(normal.slice(p, p + s));
        if (!sufs || at === undefined) continue;
        const end = this.lines.indexOf("\n", at);
        const rows = this.lines.slice(at, end < 0 ? undefined : end).split("\t").map((r) => r.split("|"));
        for (const [pc, pd, pm] of pres) {
          for (const [cat, diac, lex, root, pattern, g, m, logp] of rows) {
            if (!ab.get(pc)?.has(Number(cat))) continue;
            for (const [sc, sd, sm] of sufs) {
              if (!bc.get(Number(cat))?.has(sc) || !ac.get(pc)?.has(sc)) continue;
              const stem = combos[Number(m)], pre = combos[pm], suf = combos[sm];
              // affix rows have no part of speech, so they sit one place to the left
              const f = stem.map((v, i) => (i === 0 || v === "" ? v : pre[i - 1] || suf[i - 1] || v));
              if (f[GEN] === "-") f[GEN] = f[FORM_GEN];
              if (f[NUM] === "-") f[NUM] = f[FORM_NUM];
              const full = rewrite([pd, diac, sd].filter(Boolean).join("+"));
              out.push({
                diac: full, stem: diac, lex: lex || diac, root, pattern: patterns[Number(pattern)], gloss: this.glosses[Number(g)],
                logp: logp ? Number(logp) : -99, spvar: bare(full) !== word,
                pos: f[POS], per: f[PER], gen: f[GEN], num: f[NUM], formNum: f[FORM_NUM], asp: f[ASP], vox: f[VOX], mod: f[MOD], cas: f[CAS],
                prc3: f[PRC3], prc2: f[PRC2], prc1: f[PRC1], prc0: f[PRC0], enc0: f[ENC0],
              });
            }
          }
        }
      }
    }
    return out;
  }

  /** The reading whose vowels fit best, and how many inner vowels still differ. With `noun`, the sentence has room for a noun here. */
  private best(word: string, noun: boolean): [Analysis | undefined, number] {
    let pick: Analysis | undefined, low = Infinity, wrong = 9;
    let verb: Analysis | undefined, least = Infinity;
    const plain = bare(word);
    for (const a of this.analyze(plain)) {
      if (a.diac.includes("أَلِ") || (a.diac.slice(0, 4).includes("أَلْ") && plain.startsWith("ال"))) continue;
      const [bad, end, slips] = vowelScore(word, a.diac);
      const proper = a.pos === "noun_prop";
      const cost =
        10 * bad + 3 * end + slips + 2 * Number(a.pos === "abbrev") + 4 * Number(proper) + 6 * Number(proper && !/[\u064b-\u0652\u0670]/.test(a.lex)) +
        Number(a.per === "1" || a.per === "2") + 0.5 * Number(a.prc2 === "wa_sub") + 1.5 * Number(a.spvar) + Math.min(-a.logp, 30) / 12;
      if (cost < low) [pick, low, wrong] = [a, cost, bad];
      if (!bad && !end && cost < least && heDid(a)) [verb, least] = [a, cost];
    }
    const why = pick && verb && yields(pick, word);
    if (why === "never" || (why === "close" && !noun && none(pick!.enc0) === none(verb!.enc0) && least - low <= CLOSE)) return [verb, 0];
    return [pick, wrong];
  }

  /** Participles the dictionary lacks, rebuilt from their verb. */
  private participle(word: string): Entry | undefined {
    let core = bare(word);
    const pre: string[] = [];
    const strip = (n: number, ...keys: string[]) => {
      core = core.slice(n);
      pre.push(...keys);
    };
    for (const [p, k] of [["و", "wa_conj"], ["ف", "fa_conj"], ["ب", "bi_prep"], ["ك", "ka_prep"]]) if (core.startsWith(p + "ال")) strip(1, k);
    if (core.startsWith("ال")) strip(2, "Al_det");
    else if (core.startsWith("لل")) strip(2, "li_prep", "Al_det");
    for (const suf of ["ون", "ين", "ات", "ان", "ة", ""]) {
      if (!core.endsWith(suf)) continue;
      const stem = core.slice(0, core.length - suf.length);
      for (const [rx, build, form, passive] of [
        [/^م(.)(.)و(.)$/, "$1$2$3", 1, true], [/^مست(.)(.)(.)$/, "است$1$2$3", 10, false], [/^مت(.)ا(.)(.)$/, "ت$1ا$2$3", 6, false],
        [/^من(.)(.)(.)$/, "ان$1$2$3", 7, false], [/^م(.)ت(.)(.)$/, "ا$1ت$2$3", 8, false],
      ] as const) {
        if (!rx.test(stem)) continue;
        const none = (v: string) => v === "0" || v === "na" || v === "";
        const v = this.analyze(stem.replace(rx, build)).find(
          (a) => a.pos === "verb" && a.asp === "p" && a.vox === "a" && a.per === "3" && a.gen === "m" && a.num === "s" &&
            FORMS.get(norm(a.pattern)) === form && none(a.prc1) && none(a.prc2) && none(a.prc3) && none(a.enc0));
        if (!v) continue;
        return {
          gloss: `${passive ? "done to: " : "one who does: "}${gloss(v.gloss)}`, root: v.root.split("."), kind: passive ? "ism-maful" : "ism-fail",
          form, lemma: lemmaText(v.lex, "verb"), wazn: wazn(v.pattern) + "َ", rebuilt: true, before: pre.map((p) => PRC[p]), after: [],
        };
      }
    }
    return undefined;
  }

  private entry(word: string, noun: boolean): [Entry | undefined, Analysis | undefined, boolean] {
    const [a, bad] = this.best(word, noun);
    if (!a || (bad > 1 && a.pos === "noun_prop")) {
      const got = this.participle(word);
      if (got) return [got, undefined, true];
    }
    if (!a) return [undefined, undefined, true];
    const lem = tidy(lemmaText(a.lex, a.pos));
    if (lem === "عَلَى" || lem === "إِلَى") Object.assign(a, { pos: "prep", root: "", pattern: "" });
    let root = a.root.split(".").filter(Boolean);
    if (root.includes("NTWS") || root.some((r) => "#؟?".includes(r)) || root.length < 3) root = [];
    const verb = a.pos === "verb";
    const e: Entry & { adj?: boolean } = { gloss: gloss(a.gloss), root, lemma: lem, kind: KIND[a.pos] ?? "noun" };
    if (a.pattern && root.length && !a.pattern.includes("NTWS")) e.wazn = wazn(a.pattern) + (verb ? "َ" : "");
    const pat = norm(a.pattern), key = pat.replace(/\+َة$/, "");
    if (a.pos === "noun_prop" && lem !== "مُحَمَّد" && lem !== "اللَّٰه") {
      e.root = root = [];
      delete e.wazn;
    }
    if (verb) {
      e.kind = { p: "past", i: "present", c: "command" }[a.asp] ?? "past";
      e.form = FORMS.get(pat) ?? (root.length === 4 ? 11 : undefined);
      e.passive = a.vox === "p";
      e.who = (a.per + a.gen + a.num).replaceAll("na", "");
      e.mood = a.mod === "s" ? "nasb" : a.mod === "j" ? "jazm" : undefined;
    } else if ((a.pos === "noun" || a.pos === "adj") && root.length) {
      const passive = PASSIVE.get(key);
      if (a.num === "p" && a.formNum === "s" && pat !== "1َ2َ3" && bare(lem) !== bare(pretty(a.stem))) {
        e.kind = "broken-plural";
        e.adj = a.pos === "adj";
      } else if (MASDAR.has(pat)) [e.kind, e.form] = ["masdar", MASDAR.get(pat)];
      else if (ACTIVE.has(key)) [e.kind, e.form] = ["ism-fail", ACTIVE.get(key)];
      else if (passive && (a.pos === "adj" || passive < 4)) [e.kind, e.form] = ["ism-maful", passive];
      else if (lem.endsWith("يّ") && /ِي(ّ|ّ\+َة)$/.test(pat)) e.kind = "adjective";
    }
    if (ZARF.includes(lem)) e.kind = "zarf";
    if (["noun", "adj", "noun_prop", "noun_num", "noun_quant", "adj_comp"].includes(a.pos)) [e.num, e.gen] = [a.num, a.gen];
    e.before = [a.prc3, a.prc2, a.prc1, a.prc0].filter((p) => PRC[p]).map((p) => PRC[p]);
    const enc = ENC[a.enc0.split("_")[0]];
    e.after = enc ? [enc] : [];
    return [clean(e), a, bad > 0];
  }

  /** `noun`: the sentence has room for a noun here, see nounFits. */
  explain(word: string, noun = false): Explained {
    const key = noun ? `${word} noun` : word;
    const known = this.seen.get(key);
    if (known) return known;
    let [e, a, doubt] = this.entry(word, noun);
    const { glosses, lemmas, words } = this.head;
    if (e?.lemma && glosses[e.lemma]) e.gloss = glosses[e.lemma];
    if (e?.lemma && lemmas[e.lemma]) Object.assign(e, lemmas[e.lemma]);
    if (words[word]) [e, doubt] = [clean({ ...e, ...words[word] } as Entry), false];
    const shown = a && !doubt ? fill(word, a.diac) : word;
    const steps = e && this.chains.steps(e, shown);
    if (e && steps?.length) e.steps = steps;
    if (e) delete (e as { chain?: unknown }).chain;
    const out = { word: shown, entry: e, analysis: a, doubt };
    this.seen.set(key, out);
    return out;
  }
}

/** Drop what is empty, but keep empty lists. */
const clean = (e: Entry) =>
  Object.fromEntries(Object.entries(e).filter(([, v]) => v !== undefined && v !== null && v !== "" && v !== false)) as Entry;

const NOUNS = ["noun", "adj", "noun_prop", "noun_quant", "noun_num"];

/**
 * Whether the neighbours leave room for a noun where the spelling also allows a verb: after لا or يا, as the object of a verb,
 * or as the first half of an "of" pair (عَامَ الْفِيلِ) or before a number (عَامَ ٥٧١).
 * `before` and `after` are the text between the words.
 */
export function nounFits(prev: Explained | undefined, before: string, word: string, after: string, next: Explained | undefined): boolean {
  if (prev && !STOP.test(before) && (/^[وف]?َ?(لَا|يَا)$/.test(prev.word) || (prev.analysis?.pos === "verb" && !KANA.includes(prev.entry?.lemma ?? "")))) return true;
  if (/[\u064e\u0651]$/.test(word) && /^\s*[0-9٠-٩]/.test(after)) return true;
  const n = next?.analysis;
  if (!n || STOP.test(after) || !NOUNS.includes(n.pos) || !"gu".includes(n.cas) || !none(n.prc1) || !none(n.prc2)) return false;
  // السَّمَاوَاتِ looks the same as an object
  return (!none(n.enc0) && n.cas === "g") || (/[\u0650\u064d]\u0651?$/.test(next!.word) && !/َ?اتِ$/.test(next!.word));
}

/** Only the sentence roles that follow from the neighbouring word. */
export function role(prev: Explained | undefined, cur: Explained, joined: boolean): string | undefined {
  const c = cur.analysis, p = prev?.analysis;
  if (!c || !NOUNS.includes(c.pos)) return undefined;
  if (["bi_prep", "li_prep", "la_prep", "ka_prep"].includes(c.prc1) && c.cas === "g") return "majrur";
  if (!p || !joined || !none(c.prc2)) return undefined;
  if (p.pos === "prep" && none(p.enc0) && c.cas === "g") return "majrur";
  if ((p.pos === "noun" || p.pos === "noun_quant") && c.pos !== "adj" && c.cas === "g" && p.prc0 !== "Al_det" && none(p.enc0)) return "mudaf-ilayh";
  if (p.pos === "verb" && c.cas === "n" && p.per === "3" && p.num === "s" && c.pos !== "adj") {
    if (KANA.includes(prev?.entry?.lemma ?? "")) return "ism-kana";
    return p.vox === "p" ? "naib-fail" : "fail";
  }
  return undefined;
}
