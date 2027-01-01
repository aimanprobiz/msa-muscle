import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, test } from "vitest";
import { bare, tokenize } from "../src/prep/arabic";
import { prepare } from "../src/prep/prepare";
import { Repair } from "../src/prep/repair";
import { Words } from "../src/prep/words";

const words = new Words(gunzipSync(readFileSync("src/tools/words.bin")).toString());
const today = (s: string) => tokenize(s).map((t) => t.quran?.plain ?? bare(t.src)).join(" ");

test("a word in Quran spelling stays whole, however it was typed", () => {
  for (const w of ["أُو۟لَٰٓئِكَ", "أُوْلَٰٓئِكَ", "أُو۟لَـٰۤئِكَ"]) {
    expect(tokenize(w)).toHaveLength(1);
    expect(today(w)).toBe("أولئك");
  }
});

test("Quran spelling is turned into today's spelling", () => {
  for (const [quran, now] of JSON.parse(readFileSync(new URL("quran.json", import.meta.url), "utf8"))) expect(today(quran)).toBe(now);
});

test("other text is cut into words as before", () => {
  expect(today("هٰذَا الْقُرْآنُ، سنة ١٤٤٠هـ! قَرَأَ الآبَاءُ شَيْئًا؛ آمَنَ")).toBe("هذا القرآن سنة ه قرأ الآباء شيئا آمن");
  expect(tokenize("هٰذَا قَالَ الْقُرْآنُ آبَاءَ").filter((t) => t.src !== t.quran?.shown && t.quran)).toEqual([]);
});

test("the page keeps the Quran's spelling, and each word is explained", async () => {
  const text = "الٓمٓ أُو۟لَٰٓئِكَ يَٰقَوْمِ ٱلْكِتَٰبُ";
  // every word has its vowels, so the model's answer isn't used
  const session = { inputNames: ["a", "b"], outputNames: ["c"], run: async (i: Record<string, { dims: number[] }>) => ({ c: { data: new Float32Array(i.a.dims[1] * 18) } }) };
  const { paras, entries } = await prepare([text], words, session as never);
  const row = paras![0];
  expect(row.map((t) => t[0] + t[2]).join("")).toBe(text);
  expect(row.map((t) => t[1])).toEqual(["الم", "أولئك", "يا قوم", "الكتاب"]);
  expect(row.some((t) => t[4]?.u)).toBe(false);
  const of = (i: number) => entries![row[i][3]];
  expect(of(0).gloss).toContain("open a surah");
  expect(of(1).gloss).toContain("those");
  expect(of(2)).toMatchObject({ root: ["ق", "و", "م"], before: [["يَا", "O"]] });
  expect(of(3)).toMatchObject({ root: ["ك", "ت", "ب"] });
});

test("a tanween before a silent letter is no reason for doubt", () => {
  for (const w of ["هُدًى", "أَذًى", "إِذًا", "مُسَمًّى"]) expect(words.explain(w).doubt, w).toBe(false);
});

test("checking a pasted text doesn't change its Quran spelling", () => {
  const text = "ذَٰلِكَ ٱلْكِتَٰبُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى لِّلْمُتَّقِينَ";
  expect(new Repair(words).check([text])).toEqual({ text, words: 7, unknown: [] });
});
