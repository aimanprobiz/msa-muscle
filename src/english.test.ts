import { expect, test } from "vitest";
import { fits, parseFile, type Entry, type Token } from "./book";
import { arabicOf, englishOf, partsOf } from "./english";

const text = (words: string, first = 0): Token[] => words.split(" ").map((w, i) => ["", w, w, first + i]);
const glosses = "believe,Umar,then,go out,to,the mosque,and pray,messenger,Makkah,morning".split(",").map((gloss): Entry => ({ gloss }));
const one = { chapter: 1, title: "One", heading: true, paras: [text("a b c d e f g"), text("h i j", 7)], entries: glosses, english: [[[0, "Umar believed."], [2, "Then he went out to the mosque and prayed."]], [[0, "A messenger came to Makkah in the morning."]]] as [number, string][][] };
const two = { chapter: 2, title: "Two", heading: false, paras: [text("a b c d e")], entries: [] };

test("a page has the sentences that are on it", () => {
  expect(englishOf([one], [1, 0, 0], [1, 1, 2])).toMatchObject({ missing: false, pieces: [{ title: "One" }, { text: "Umar believed. Then he went out to the mosque and prayed." }, { text: "A messenger came to Makkah in the morning." }] });
  expect(englishOf([{ ...one, heading: false }], [1, 0, 0], [1, 0, 1]).pieces).toMatchObject([{ text: "Umar believed." }]);
});

test("a sentence that runs over the edge is cut where the page is, and goes on there on the next page", () => {
  const plain = { ...one, heading: false };
  expect(englishOf([plain], [1, 0, 0], [1, 0, 5]).pieces).toMatchObject([{ text: "Umar believed. Then he went out to the mosque …" }]);
  expect(englishOf([plain], [1, 0, 6], [1, 1, 0]).pieces).toMatchObject([{ text: "… and prayed." }, { text: "A messenger came …" }]);
});

test("what isn't translated is said", () => {
  expect(englishOf([one, two], [1, 1, 0], [2, 0, 1])).toMatchObject({ missing: true, pieces: [{ title: "One" }, { text: "A messenger came to Makkah in the morning." }] });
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

test("gives the Arabic of the page, to copy", () => {
  const paras = [[["", "قال", "قَالَ", 0], [" ", "زيد", "زَيْدٌ", 0], [". ", "ثم", "ثُمَّ", 0], [" ", "ذهب", "ذَهَبَ", 0, { z: "." }]], [["", "نعم", "نَعَمْ", 0]]] as Token[][];
  const chapters = [{ chapter: 0, arabic: "باب", heading: true, paras }];
  const copy = (...a: Parameters<typeof partsOf<(typeof chapters)[number]>>) => partsOf(...a).map(arabicOf).join("\n\n");
  expect(copy(chapters, [0, 0, 0], [0, 0, 1])).toBe("باب\n\nقال زيد");
  expect(copy([{ ...chapters[0], heading: false }], [0, 0, 2], [0, 1, 0])).toBe("ثم ذهب.\n\nنعم");
});
