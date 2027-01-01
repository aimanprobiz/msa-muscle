import { expect, test } from "vitest";
import type { Token } from "./book";
import { applyFixes, cut, vowelOf, withShadda, withVowel } from "./fixes";

const t = (w: string, extra?: Token[4]): Token => extra ? [" ", "x", w, 0, extra] : [" ", "x", w, 0];
const text = { paras: [[t("كَتَبَ", { u: true, r: "fail", z: "." }), t("كَتَبَ")]], entries: [{ gloss: "he wrote", root: ["ك", "ت", "ب"] }] };
const see = (fixes: Parameters<typeof applyFixes>[2]) => { const r = applyFixes(text, 2, fixes); return r.paras[0].map((x) => [x[2], r.entries[x[3]].gloss]); };

test("a correction changes one word, or the word everywhere", () => {
  const fix = { was: "كَتَبَ", word: "كُتِبَ", gloss: "it was written", at: 1 };
  expect(see({ "2,0,1": fix })).toEqual([["كَتَبَ", "he wrote"], ["كُتِبَ", "it was written"]]);
  expect(see({ "=كَتَبَ": fix })).toEqual([["كُتِبَ", "it was written"], ["كُتِبَ", "it was written"]]);
  expect(see({ "=كَتَبَ": fix, "2,0,1": { ...fix, gloss: "mine" } })[1]).toEqual(["كُتِبَ", "mine"]);
  expect(applyFixes(text, 2, { "=كَتَبَ": fix }).paras[0][0][4]).toEqual({ z: ".", fix: "=كَتَبَ" }); // no doubt or old role left
  expect(text.entries).toHaveLength(1);
});

test("a correction doesn't count for another place or another text", () => {
  const fix = { was: "ذَهَبَ", word: "ذُهِبَ", at: 1 };
  expect(see({ "2,0,1": fix })).toEqual(see({}));
  expect(see({ "1,0,1": { ...fix, was: "كَتَبَ" } })).toEqual(see({}));
});

test("the vowel of a letter changes and its other marks stay", () => {
  expect(cut("تَسْتَعْجِلُ")).toEqual(["تَ", "سْ", "تَ", "عْ", "جِ", "لُ"]);
  expect(withVowel("لُ", "\u0652")).toBe("لْ");
  expect(withVowel("بَّ", "\u064f")).toBe("ب\u0651\u064f");
  expect(withVowel("لَٰ", "\u0650")).toBe("ل\u0650\u0670");
  expect(withShadda("بَ", true)).toBe("ب\u0651\u064e");
  expect(withShadda("ب\u0651\u064e", false)).toBe("بَ");
  expect([vowelOf("ل\u06e1"), vowelOf("ل")]).toEqual(["\u0652", ""]);
  for (const w of ["أُو۟لَٰٓئِكَ", "شَيْـًٔا"]) expect(cut(w).join("")).toBe(w);
});
