import { expect, test } from "vitest";
import type { Token } from "./book";
import { sentencesOf } from "./rough";

const tokens = (s: string): Token[] => {
  const out: Token[] = [];
  let pre = "";
  for (const m of s.matchAll(/[\u0621-\u0652]+|[^\u0621-\u0652]+/g)) {
    if (/[\u0621-\u064a]/.test(m[0])) { out.push([pre, m[0], m[0], -1]); pre = ""; } else pre = m[0];
  }
  if (pre && out.length) out[out.length - 1][4] = { z: pre };
  return out;
};

test("a paragraph is cut at its stops, and each sentence knows its first word", () => {
  expect(sentencesOf(tokens("قَالَ: «ذَهَبَ الْوَلَدُ.» ثُمَّ رَجَعَ! (وَنَامَ)."))).toEqual([[0, "قال: «ذهب الولد.»"], [3, "ثم رجع!"], [5, "(ونام)."]]);
});

test("a long text without stops is cut at a comma, or between words", () => {
  const word = "كلمة";
  const long = `${Array(30).fill(word).join(" ")}، ${Array(30).fill(word).join(" ")}`;
  const got = sentencesOf(tokens(long));
  expect(got.map((s) => s[0])).toEqual([0, 30]);
  expect(got[0][1].endsWith("،")).toBe(true);
  expect(got.map((s) => s[1]).join(" ")).toBe(long);
  const none = sentencesOf(tokens(Array(90).fill(word).join(" ")));
  expect(none.map((s) => s[0])).toEqual([0, 40, 80]);
});

test("nothing gives nothing", () => expect(sentencesOf([])).toEqual([]));
