import { expect, test } from "vitest";
import type { Token } from "./book";
import { share, withEdits, without, withParts } from "./edits";
import { englishOf } from "./english";

const words = (n: number): Token[] => Array.from({ length: n }, () => [" ", "كلمة", "كَلِمَة", -1]);
const text = { chapter: 0, paras: [words(10), words(6)], entries: [] };
const rough = { 0: [[0, "One two three four five."], [5, "Six seven eight nine ten."]] as [number, string][] };
const page = (edits: Parameters<typeof withEdits>[2], from: number, to: number) => englishOf([{ ...text, heading: false, english: withEdits(text, rough, edits) }], [0, 0, from], [0, 0, to]);

test("your English takes the place of the rough English on its words only", () => {
  const edits = withParts({}, [text], [{ part: { chapter: 0, para: 0, from: 0, to: 4 }, text: "Better." }], 1);
  expect(page(edits, 0, 9).pieces[0].text).toBe("Better. Six seven eight nine ten.");
  expect(page(edits, 0, 4)).toMatchObject({ yours: true, others: false, missing: false });
  expect(page(edits, 5, 9)).toMatchObject({ yours: false, others: true });
  // other paragraphs still have none
  expect(englishOf([{ ...text, heading: false, english: withEdits(text, undefined, edits) }], [0, 0, 0], [0, 1, 5]).missing).toBe(true);
});

test("without any rough English, the words around yours are missing", () => {
  const english = withEdits(text, undefined, { "0,0,0,4": { text: "Mine.", at: 1 } });
  expect(englishOf([{ ...text, heading: false, english }], [0, 0, 0], [0, 0, 9])).toMatchObject({ missing: true, yours: true, pieces: [{ text: "Mine." }] });
  expect(englishOf([{ ...text, heading: false, english }], [0, 0, 0], [0, 0, 4]).missing).toBe(false);
});

test("a later edit of other words keeps the rest of an earlier one", () => {
  const first = withParts({}, [text], [{ part: { chapter: 0, para: 0, from: 0, to: 9 }, text: "a b c d e f g h i j" }], 1);
  const next = withParts(first, [text], [{ part: { chapter: 0, para: 0, from: 5, to: 9 }, text: "NEW" }], 2);
  expect(Object.keys(next)).toEqual(["0,0,0,4", "0,0,5,9"]);
  expect(page(next, 0, 9).pieces[0].text).toMatch(/^a b c .*NEW$/);
  // from two devices, the later one counts where they overlap
  expect(page({ ...next, ...first }, 5, 9).pieces[0].text).toBe("NEW");
  const back = without(next, [text], [{ chapter: 0, para: 0, from: 5, to: 9 }], [0]);
  expect(page(back, 5, 9).pieces[0].text).toBe("Six seven eight nine ten.");
});

test("an edit that doesn't fit the text is left out", () => {
  expect(withEdits(text, rough, { "0,0,0,99": { text: "x", at: 1 }, "0,7,0,1": { text: "x", at: 1 } })).toBe(rough);
});

test("a pasted text is shared out over the page", () => {
  const h = { heading: true, size: 5 }, p = (size: number) => ({ heading: false, size });
  expect(share("Title\n\nOne.\n\nTwo.", [h, p(50), p(50)])).toEqual(["Title", "One.", "Two."]);
  expect(share("**One.**\nTwo.", [h, p(50), p(50)])).toEqual([undefined, "One.", "Two."]);
  // all of it in one block, cut between sentences
  expect(share("The first is here. It is long. The second one is as long as that.", [p(30), p(34)])).toEqual(["The first is here. It is long.", "The second one is as long as that."]);
  // more lines than paragraphs
  expect(share("aaaa\nbbbb\ncccccccc", [p(8), p(8)])).toEqual(["aaaa\nbbbb", "cccccccc"]);
  expect(share("Cities\nThe first long line of it here\nand the second long line of it", [h, p(60)])).toEqual(["Cities", "The first long line of it here\nand the second long line of it"]);
  expect(share("Only one.", [p(10), p(10)]).join("")).toBe("Only one.");
});
