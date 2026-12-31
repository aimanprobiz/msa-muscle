/**
 * Quran text is written in its own spelling, with small marks that no other text has. The dictionary knows only today's
 * spelling, so a word is looked up in that, and shown as it was written. The Python twin is prepare/quran.py.
 */

import type { Piece } from "../book";

/** Marks that belong to the letter before them: long vowels, tanween, silent letters and signs for stopping. */
export const QURAN_MARKS = "\u0305\u0653-\u0657\u065c\u065e\u06d6-\u06dc\u06df-\u06e8\u06ea-\u06ed\u08f0-\u08f2";

const QURAN = new RegExp(`[${QURAN_MARKS}\u0671\u06cc]|\u0640?\u0670|^.[\u064e-\u0650]?\u0651|\u0650\u0651?ى|ءَا|[\u064e-\u0650\u0652]ء.|^[وف]?ءَ|آ(?=[\u064b-\u0652]*(?:[ءؤئ]|.\u0651|$))`);
export const isQuran = (w: string) => QURAN.test(w);

const FATHA = "\u064e", DAMMA = "\u064f", KASRA = "\u0650", SHADDA = "\u0651", SUKUN = "\u0652";
const MADDA = "\u0653", ABOVE = "\u0654", BELOW = "\u0655", LONG = "\u0670", SILENT = "\u06df", MEEM = "\u06e2";
const VOWELS = [FATHA, DAMMA, KASRA];
const TANWEEN: Record<string, string> = { [FATHA]: "\u064b", [DAMMA]: "\u064c", [KASRA]: "\u064d" };
/** The same sign typed in different ways. */
const SAME: Record<string, string> = {
  "\u06e1": SUKUN, "\u08f0": "\u064b", "\u065e": "\u064b", "\u08f1": "\u064c", "\u0657": "\u064c", "\u08f2": "\u064d", "\u0656": "\u064d",
  "\u06e4": MADDA, "\u06e0": "", "\u06ed": MEEM, "\u06cc": "ي", "ٱ": "ا", "آ": "ا\u0653", "أ": "ا\u0654", "إ": "ا\u0655", "ؤ": "و\u0654", "ئ": "ي\u0654",
};
const SEATS: Record<string, string> = { "ا\u0654": "أ", "ا\u0655": "إ", "و\u0654": "ؤ", "ي\u0654": "ئ", "ى\u0654": "ئ" };

/** Words that are still written without their long a today. */
const SHORT = /^[وفبكلأ]*(?:ال)?(?:ءله|له|لهكم|لهنا|لهه|لههم|لهك|لهي|إله.*|رحمن|ه(?:ذ.*|ؤلاء|كذا)|ذلك.*|أولئك.*|لكن.*)$/;

/** Endings that are written with another letter today. The first group is one man's verb, which has no alif after its و. */
const ENDINGS: [RegExp, string][] = [
  [/^([وفلأ]*(?:[يتنأ](?:تلو|دعو|رجو|عفو|شكو|بلو|ربو|محو|خلو)|أولو|ملاقو|باسطو|بنو))ا$/, "$1"],
  [/^([وف]?لد|.*أقص)ا$/, "$1ى"],
  [/^([وف]?[رن])آ$/, "$1أى"],
  [/^([وف]?.+ءو)$/, "$1ا"],
  [/^([وفل]*[يتنأم]ح)ي$/, "$1يي"],
];

type Item = [c: string, marks: Set<string>];

function parse(w: string): Item[] {
  // where the sukun has a sign of its own, a round one says that the letter is silent
  if (/\u06e1/.test(w)) w = w.replaceAll(SUKUN, SILENT);
  const out: Item[] = [];
  for (const c of [...w].map((c) => SAME[c] ?? c).join("")) {
    if (/[\u0621-\u064a\u06e5\u06e6]/.test(c)) out.push([c, new Set()]);
    else if (c === "\u06e7" || c === "\u06e8") {
      const small: Item = [c === "\u06e7" ? "ي" : "ن", new Set()];
      if (out.at(-1)?.[0] === "\u0640") small[1] = out.pop()![1];
      out.push(small);
    } else if (/[\u064b-\u0655\u0670\u06df\u06e2]/.test(c)) out.at(-1)?.[1].add(c);
  }
  return out;
}

export interface Standard {
  word: string;
  /** a word of its own that is joined to this one: يَا or هَا */
  call?: Piece;
  /** today's spelling without tashkil, when it isn't just the word: يا قوم */
  plain?: string;
  /** letters that open a surah and are read by their names */
  opening?: boolean;
}

export function standard(w: string): Standard {
  let ls = parse(w);
  const opening = ls.every(([, m]) => !VOWELS.some((v) => m.has(v))) && ls.some(([c, m]) => m.has(MADDA) && c !== "ا");
  // tatweel only carries what is on it
  for (let i = 0; i < ls.length; i++) {
    const [c, m] = ls[i];
    const seat = [ABOVE, BELOW].find((h) => m.has(h));
    if (seat) {
      m.delete(seat);
      ls[i][0] = SEATS[c + seat] ?? "ء";
      if (c === "\u0640" || !SEATS[c + seat]) ls[i][0] = "ء";
    } else if (c === "\u0640") {
      if (i) m.forEach((x) => ls[i - 1][1].add(x));
      ls.splice(i--, 1);
    }
  }
  if (!ls.length) return { word: w };
  ls[0][1].delete(SHADDA);

  let call: Piece | undefined;
  const at = ls[0][0] === "و" || ls[0][0] === "ف" ? 1 : 0;
  if (ls.length - at > 2 && ls[at][1].has(LONG) && (ls[at][0] === "ي" || (ls[at][0] === "ه" && ls[at + 1][0] === "أ"))) {
    call = ls[at][0] === "ي" ? ["يَا", "O"] : ["هَا", "look, here"];
    ls = [...ls.slice(0, at), ...ls.slice(at + 1)];
  }

  // two letters that share one place: الليل, اللاتي, واسأل
  const l = ls.findIndex(([c], i) => c === "ل" && i > 0 && ls[i - 1][0] === "ا");
  if (l > 0 && l < 3 && ls[l][1].has(SHADDA) && (ls[l][1].has(LONG) || /^(?:يل|ذان)/.test(ls.slice(l + 1).map(([c]) => c).join("")))) ls.splice(l, 0, ["ل", new Set()]);
  const ask = ls.map(([c]) => c).join("");
  if (/^[وف]س[ءأ]ل/.test(ask) && !VOWELS.some((v) => ls[1][1].has(v))) ls.splice(1, 0, ["ا", new Set()]);

  const skeleton = ls.map(([c]) => c).join("");
  const short = SHORT.test(skeleton);
  const out: Item[] = [];
  ls.forEach(([c, m], i) => {
    const last = i === ls.length - 1;
    const before = out.at(-1);
    const own = VOWELS.some((v) => m.has(v)) || Object.values(TANWEEN).some((v) => m.has(v));
    const long = m.delete(LONG);
    const silent = m.delete(SILENT) || (c === "ا" && m.has(SUKUN));
    const small = m.delete(MEEM);
    const madda = m.delete(MADDA);
    if (small && last) for (const v of VOWELS) if (m.delete(v)) m.add(TANWEEN[v]);
    if (c === "\u06e5" || c === "\u06e6") {
      const y = c === "\u06e6";
      if (last ? y && before?.[0] === "ي" : true) out.push([y ? "ي" : "و", m]);
      return;
    }
    if (silent && c === "ا") {
      if (last && before?.[0] === "ؤ") before[0] = "اآ".includes(out.at(-2)?.[0] ?? "") ? "ء" : "أ";
      else if (last ? before?.[0] === "و" : skeleton.includes("مائ")) out.push([c, new Set()]);
      return;
    }
    if (silent && !(c === "و" && ls[i + 1]?.[0] === "ل")) return;
    if (c === "أ" && madda) return void out.push(["آ", new Set()]);
    if (c === "ا" && madda && !last && !/[ءأإؤئ]/.test(ls[i + 1][0]) && !ls[i + 1][1].has(SHADDA) && !ls[i + 1][1].has(SUKUN)) return void out.push(["آ", new Set()]);
    if (long && !own && "وىي".includes(c)) return void out.push([last && c !== "و" ? "ى" : "ا", new Set()]);
    if (c === "ا" && (before?.[0] === "ء" || before?.[0] === "أ") && before[1].has(FATHA) && !own) return void out.splice(-1, 1, ["آ", new Set()]);
    if (c === "ى" && (own || !last || before?.[1].has(KASRA))) c = "ي";
    if (c === "ا" && last && before?.[0] === "أ" && before[1].has(TANWEEN[FATHA])) return;
    if (c === "ء" && (ls[i + 1]?.[0] === "أ" || (ls[i + 1]?.[0] === "ا" && ls[i + 1][1].has(MADDA))) && !i) {
      if (ls[1][0] === "ا") return;
      c = "أ";
    }
    // an a that is long makes one letter with its hamza, as in بآيات
    const prefix = i < 3 && "بلك".includes(before?.[0] ?? "");
    const joins = m.has(FATHA) && !small && (prefix || !before?.[1].has(KASRA)) && (long || (ls[i + 1]?.[0] === "ا" && !ls[i + 1][1].size));
    if (c === "ء" && i && before) c = joins ? "أ" : i === 1 && before[0] === "أ" && m.has(KASRA) ? "إ" : last ? c : seat(before, m);
    out.push([c, m]);
    if (long && !short) {
      if (c === "ء" || c === "أ") out.splice(-1, 1, ["آ", new Set()]);
      else out.push(["ا", new Set()]);
    } else if (long) m.add(LONG);
  });
  const plain = out.map(([c]) => c).join("");
  const [, to] = ENDINGS.find(([from]) => from.test(plain)) ?? [];
  const none = !out.at(-1)?.[1].size;
  if (to === "$1") out.pop();
  else if (to === "$1ى" && none && !out.at(-2)?.[1].has(TANWEEN[FATHA])) out.splice(-1, 1, ["ى", new Set()]);
  else if (to === "$1أى") out.splice(-1, 1, ["أ", new Set([FATHA])], ["ى", new Set()]);
  else if (to === "$1ا" && none && out.at(-2)?.[1].has(DAMMA)) out.push(["ا", new Set()]);
  else if (to === "$1يي") out.push(["ي", new Set()]);
  const word = out.map(([c, m]) => c + [...m].join("")).join("");
  if (!call) return { word, opening };
  const letters = out.map(([c]) => c).join("");
  return { word, call, plain: `${letters.slice(0, at)}${call[0].replace(FATHA, "")} ${letters.slice(at)}`, opening };
}

/** The letter that carries a hamza inside a word. */
function seat([c, m]: Item, own: Set<string>): string {
  const has = (v: string) => own.has(v) || own.has(TANWEEN[v]);
  if (has(KASRA) || m.has(KASRA) || (c === "ي" && !VOWELS.some((v) => m.has(v)))) return "ئ";
  if ("او".includes(c) && has(FATHA) && !m.has(FATHA)) return "ء";
  if (own.has(TANWEEN[FATHA]) && !m.has(FATHA)) return "ء";
  if (has(DAMMA) || m.has(DAMMA)) return "ؤ";
  return "أ";
}
