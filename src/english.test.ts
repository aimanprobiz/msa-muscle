import { expect, test } from "vitest";
import { fits, parseFile, type Token } from "./book";
import { englishOf } from "./english";

const one = { chapter: 1, title: "One", heading: true, words: [10, 4], english: [[[0, "First."], [6, "Second."]], [[0, "Third."]]] as [number, string][][] };
const two = { chapter: 2, title: "Two", heading: false, words: [5] };

test("a page has the sentences that are on it, also those that run over its edge", () => {
  expect(englishOf([one], [1, 0, 0], [1, 1, 3])).toEqual({ missing: false, pieces: [{ title: "One" }, { text: "First. Second." }, { text: "Third." }] });
  expect(englishOf([{ ...one, heading: false }], [1, 0, 7], [1, 1, 1]).pieces).toEqual([{ text: "… Second." }, { text: "Third. …" }]);
  expect(englishOf([{ ...one, heading: false }], [1, 0, 0], [1, 0, 5]).pieces).toEqual([{ text: "First." }]);
});

test("what isn't translated is said", () => {
  expect(englishOf([one, two], [1, 1, 0], [2, 0, 1])).toEqual({ missing: true, pieces: [{ title: "One" }, { text: "Third." }] });
});

test("an English file is told apart from a book, and checked against the text", () => {
  const file = { format: "msa-muscle-english", version: 1, book: "a", title: "A", chapters: { 0: { title: "One", words: [2], english: [[[0, "First."]]] } } };
  expect(parseFile(JSON.stringify(file))).toEqual(file);
  expect(() => parseFile(JSON.stringify({ ...file, version: 2 }))).toThrow(/newer version/);
  expect(() => parseFile("hello")).toThrow(/prepared book/);
  const paras: Token[][] = [[["", "a", "a", 0], ["", "b", "b", 0]]];
  expect(fits(paras, [2])).toBe(true);
  expect(fits(paras, [3])).toBe(false);
  expect(fits(paras, [2, 1])).toBe(false);
});
