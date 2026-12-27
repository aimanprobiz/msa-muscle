import type { Entry, Piece } from "./book";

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

const WHO: Record<string, string> = {
  "3ms": "he", "3fs": "she, it", "3md": "both of them", "3fd": "both of them", "3mp": "they", "3fp": "they (women)",
  "2ms": "you", "2fs": "you (woman)", "2md": "you two", "2fd": "you two", "2ud": "you two", "2mp": "you all", "2fp": "you all (women)",
  "1us": "I", "1ms": "I", "1fs": "I", "1up": "we", "1mp": "we", "1fp": "we",
};
export const whoOf = (e: Entry) => (e.kind === "command" ? undefined : e.who && WHO[e.who]);

const ROLES: Record<string, [ar: string, en: string]> = {
  fail: ["فاعل", "the doer of the verb"],
  "naib-fail": ["نائب فاعل", "stands in for the unnamed doer"],
  "ism-kana": ["اسم كان وأخواتها", "the noun of كان or one of its sisters"],
  majrur: ["مجرور", "comes after a حرف جر"],
  "mudaf-ilayh": ["مضاف إليه", "the second half of an “of” pair"],
};
export const roleOf = (r?: string) => (r ? ROLES[r] : undefined);

export interface Step {
  ar: string;
  note: string;
}

const bare = (s: string) => s.replace(/[\u064b-\u0652\u0670\u0640]/g, "");
const VERBS = ["past", "present", "command"];

/** From the root letters to the word on the page, one change at a time. */
export function buildSteps(e: Entry, word: string): Step[] {
  if (!e.root?.length || !e.lemma) return [];
  const steps: Step[] = [{ ar: e.root.join(" "), note: "root" }];
  const verb = VERBS.includes(e.kind ?? "");
  const plural = e.kind === "broken-plural";
  const onWazn = !plural && e.wazn ? `on the pattern ${e.wazn}` : undefined;
  steps.push({
    ar: e.lemma,
    note: verb || e.rebuilt ? ["basic verb, “he did”", onWazn].filter(Boolean).join(", ") : plural ? "singular" : (onWazn ?? "basic word"),
  });
  const inflected =
    e.kind === "past" ? "past" : e.kind === "present" ? "present" : e.kind === "command" ? "command" : undefined;
  if (plural && e.wazn) steps.push({ ar: e.wazn, note: "pattern of the broken plural" });
  const attached = [...(e.before ?? []), ...(e.after ?? [])] as Piece[];
  if (bare(e.lemma) !== bare(word) || e.lemma !== word || attached.length) {
    const who = whoOf(e);
    const what = [
      inflected && `${e.passive ? "passive " : ""}${inflected}${who ? `, “${who}”` : ""}`,
      !verb && e.num === "d" && "pair",
      !verb && !plural && e.num === "p" && "plural",
      attached.length > 0 && `with ${attached.map(([t]) => t).join(" + ")}`,
    ].filter(Boolean);
    steps.push({ ar: word, note: what.length ? what.join(", ") : "as it stands in the sentence" });
  }
  return steps;
}
