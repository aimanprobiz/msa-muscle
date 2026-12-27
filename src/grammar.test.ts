import { expect, test } from "vitest";
import { parseBook } from "./book";
import { buildSteps, formOf, kindOf, rootClass } from "./grammar";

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

test("a verb goes from root to basic verb to the word on the page", () => {
  const e = { root: ["ش", "و", "ر"], lemma: "اِسْتَشَارَ", wazn: "اِسْتَفْعَلَ", kind: "present", form: 10, who: "1up", before: [["وَ", "and"]] as [string, string][] };
  expect(buildSteps(e, "وَنَسْتَشِيرُ").map((s) => s.ar)).toEqual(["ش و ر", "اِسْتَشَارَ", "وَنَسْتَشِيرُ"]);
  expect(buildSteps(e, "وَنَسْتَشِيرُ")[2].note).toBe("present, “we”, with وَ");
  expect(formOf(e)?.label).toContain("Form X ");
});

test("a broken plural shows its singular and its pattern", () => {
  const e = { root: ["ق", "ف", "ل"], lemma: "قَافِلَة", wazn: "فَوَاعِل", kind: "broken-plural", num: "p" };
  expect(buildSteps(e, "قَوَافِلُ").map((s) => s.note)).toEqual(["root", "singular", "pattern of the broken plural", "as it stands in the sentence"]);
});

test("passive verbs point to the passive chapter", () => {
  expect(kindOf({ kind: "past", passive: true })?.see).toBe("Nahw, chapter 8");
});

test("other files are refused with a clear message", () => {
  expect(() => parseBook("hello")).toThrow(/prepared book/);
  expect(() => parseBook('{"format":"else"}')).toThrow(/prepared book/);
  expect(() => parseBook('{"format":"msa-muscle-book","version":2,"id":"a","chapters":[],"entries":[]}')).toThrow(/newer version/);
});
