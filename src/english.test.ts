import { expect, test } from "vitest";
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
