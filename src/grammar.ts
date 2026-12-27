import type { Entry, Step } from "./book";

/** Names follow the Bayyinah textbook, and `see` points to its chapters. */
interface Kind {
  ar: string;
  en: string;
  see?: string;
}

const KINDS: Record<string, Kind> = {
  past: { ar: "فعل ماضٍ", en: "past-tense verb", see: "Nahw, chapter 6" },
  present: { ar: "فعل مضارع", en: "present-tense verb", see: "Nahw, chapter 7" },
  command: { ar: "فعل أمر", en: "command", see: "Nahw, chapter 7" },
  masdar: { ar: "مصدر", en: "verbal noun, the name of the action" },
  "ism-fail": { ar: "اسم فاعل", en: "the one doing it" },
  "ism-maful": { ar: "اسم مفعول", en: "the one it is done to" },
  "broken-plural": { ar: "جمع تكسير", en: "broken plural", see: "Sarf, chapter 13" },
  noun: { ar: "اسم", en: "noun", see: "Nahw, chapter 1" },
  adjective: { ar: "صفة", en: "adjective", see: "Nahw, chapter 4" },
  comparative: { ar: "اسم تفضيل", en: "more or most" },
  name: { ar: "اسم علم", en: "name" },
  number: { ar: "عدد", en: "number", see: "Advanced Nahw, chapter 17" },
  pronoun: { ar: "ضمير", en: "pronoun", see: "Nahw, chapter 2" },
  "ism-ishara": { ar: "اسم إشارة", en: "pointing word", see: "Nahw, chapter 4" },
  "ism-mawsul": { ar: "اسم موصول", en: "who, which, that", see: "Advanced Nahw, chapter 12" },
  "question-word": { ar: "ما / اسم استفهام", en: "question or linking word", see: "Advanced Structures, chapter 2" },
  zarf: { ar: "ظرف", en: "time or place word" },
  adverb: { ar: "ظرف", en: "adverb" },
  harf: { ar: "حرف", en: "particle", see: "Nahw, chapter 1" },
  "harf-jarr": { ar: "حرف جر", en: "preposition", see: "Nahw, chapter 2" },
  "harf-nasb": { ar: "حرف نصب", en: "makes the next noun mansub", see: "Nahw, chapter 2" },
  "harf-negation": { ar: "حرف نفي", en: "negation", see: "Nahw, chapter 9" },
};

export const kindOf = (e: Entry): Kind | undefined => {
  const k = e.kind ? KINDS[e.kind] : undefined;
  if (k && e.passive) return { ...k, ar: `${k.ar} مبني للمجهول`, en: `${k.en}, passive`, see: "Nahw, chapter 8" };
  return k;
};

const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

export function formOf(e: Entry): { label: string; see: string } | undefined {
  if (!e.form) return undefined;
  if (e.form === 11) return { label: "4-letter verb (رباعي)", see: "Sarf, chapter 11" };
  return e.form === 1
    ? { label: "Form I (ثلاثي مجرد)", see: "Sarf, chapter 3" }
    : { label: `Form ${ROMAN[e.form]} (ثلاثي مزيد فيه)`, see: "Sarf, chapter 2" };
}

const weak = (c: string) => c === "و" || c === "ي";
const hamza = (c: string) => "ءأؤئإ".includes(c);

/** The irregularity of a root, in the order the textbook teaches them. */
export function rootClass(root: string[] | undefined): { ar: string; en: string; see: string } | undefined {
  if (!root || root.length !== 3) return undefined;
  const [f, a, l] = root;
  if ([f, a, l].filter(weak).length > 1) return { ar: "لفيف", en: "two weak letters", see: "Sarf, chapter 10" };
  if (weak(l)) return { ar: "ناقص", en: "weak last letter", see: "Sarf, chapter 9" };
  if (weak(a)) return { ar: "أجوف", en: "weak middle letter", see: "Sarf, chapter 8" };
  if (a === l) return { ar: "مضاعف", en: "doubled letter", see: "Sarf, chapter 7" };
  if (weak(f)) return { ar: "مثال", en: "weak first letter", see: "Sarf, chapter 6" };
  if (root.some(hamza)) return { ar: "مهموز", en: "contains a hamza", see: "Sarf, chapter 5" };
  return undefined;
}

const ROLES: Record<string, [ar: string, en: string]> = {
  fail: ["فاعل", "the doer of the verb"],
  "naib-fail": ["نائب فاعل", "stands in for the unnamed doer"],
  "ism-kana": ["اسم كان وأخواتها", "the noun of كان or one of its sisters"],
  majrur: ["مجرور", "comes after a حرف جر"],
  "mudaf-ilayh": ["مضاف إليه", "the second half of an “of” pair"],
};
export const roleOf = (r?: string) => (r ? ROLES[r] : undefined);

/** Why a word has no steps, or nothing when it has them. */
export function noStepsReason(e: Entry): string | undefined {
  if (e.steps?.length) return undefined;
  if (e.loan) return "Borrowed from another language, so it has no Arabic root.";
  if (e.kind === "name") return "A name, so it isn't broken down.";
  if (e.kind?.startsWith("harf") || ["pronoun", "ism-ishara", "ism-mawsul", "question-word"].includes(e.kind ?? "")) {
    return "A fixed word. It isn't built from a root.";
  }
  return undefined;
}

export type Paint = "root" | "changed" | "added";

const MARK = /[\u064b-\u0652\u0670]/;
const NO_JOIN = "اأإآدذرزوؤءةى"; // these don't connect to the letter after them
const ZWJ = "\u200d";

/**
 * Split a step into coloured runs. A joiner at each cut keeps the letters connected in every browser,
 * and لا stays whole because the two letters are drawn as one shape.
 */
export function paintStep([text, , root, changed]: Step): [string, Paint][] {
  const letters: string[] = [];
  for (const c of text) {
    if (MARK.test(c) && letters.length) letters[letters.length - 1] += c;
    else letters.push(c);
  }
  const runs: [string, Paint][] = [];
  letters.forEach((l, i) => {
    let paint: Paint = root.includes(i) ? "root" : changed.includes(i) ? "changed" : "added";
    const last = runs[runs.length - 1];
    const before = letters[i - 1]?.[0];
    if (last && before === "ل" && "اأإآ".includes(l[0])) paint = last[1];
    if (last?.[1] === paint) {
      last[0] += l;
      return;
    }
    const joined = before && !NO_JOIN.includes(before) && l[0] !== "ء" && before !== " " && l[0] !== " ";
    if (joined) last[0] += ZWJ;
    runs.push([(joined ? ZWJ : "") + l, paint]);
  });
  return runs;
}
