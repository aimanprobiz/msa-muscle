import { expect, test } from "vitest";
import { parseBook } from "./book";
import { kindOf, noStepsReason, paintStep, rootClass } from "./grammar";

test("root types follow the textbook's order", () => {
  const type = (r: string) => rootClass(r.split(" "))?.ar;
  expect(type("ق و ل")).toBe("أجوف");
  expect(type("ر ج و")).toBe("ناقص");
  expect(type("ح ي ي")).toBe("لفيف");
  expect(type("ح ق ق")).toBe("مضاعف");
  expect(type("و ق ع")).toBe("مثال");
  expect(type("أ خ ذ")).toBe("مهموز");
  expect(type("ك ت ب")).toBeUndefined();
  expect(type("ج غ ر ف")).toBeUndefined();
});

const text = (runs: [string, string][]) => runs.map(([t]) => t).join("").replaceAll("\u200d", "");

test("root letters, changed letters and added letters are told apart", () => {
  const runs = paintStep(["يَسْتَطِيعُ", "", [3, 5], [4]]);
  expect(runs.map((r) => r[1])).toEqual(["added", "root", "changed", "root"]);
  expect(text(runs)).toBe("يَسْتَطِيعُ");
});

test("cut letters stay joined, except after letters that never join", () => {
  expect(paintStep(["كَاتِب", "", [0, 2, 3], []])).toEqual([["كَ\u200d", "root"], ["\u200dا", "added"], ["تِب", "root"]]);
});

test("لا is never cut in two", () => {
  expect(paintStep(["سَلَام", "", [0, 1, 3], []])).toEqual([["سَلَام", "root"]]);
});

test("a word without steps says why", () => {
  expect(noStepsReason({ kind: "harf-jarr" })).toContain("fixed word");
  expect(noStepsReason({ kind: "adjective", loan: true })).toContain("Borrowed");
  expect(noStepsReason({ kind: "noun", steps: [["ق و ل", "the root letters", [], []]] })).toBeUndefined();
});

test("passive verbs point to the passive chapter", () => {
  expect(kindOf({ kind: "past", passive: true })?.see).toBe("Nahw, chapter 8");
});

test("other files are refused with a clear message", () => {
  expect(() => parseBook("hello")).toThrow(/prepared book/);
  expect(() => parseBook('{"format":"else"}')).toThrow(/prepared book/);
  expect(() => parseBook('{"format":"msa-muscle-book","version":2,"id":"a","chapters":[],"entries":[]}')).toThrow(/newer version/);
});
