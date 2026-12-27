import { expect, test } from "vitest";
import { dropRunning, joinPages, toLines, toParts, type Piece } from "./layout";

/** Lay a line out from right to left, one letter per piece, as the PDF reader gives it. */
const line = (s: string, y: number, right = 500, size = 12): Piece[] => {
  let x = right;
  return [...s].map((str) => ({ str, x: (x -= 5), y, width: 5, size }));
};

test("letters are put in reading order, and numbers keep theirs", () => {
  const text = toLines([...line("كتب في ", 100), { str: "1", x: 455, y: 100, width: 5, size: 12 }, { str: "2", x: 460, y: 100, width: 5, size: 12 }]);
  expect(text.map((l) => l.text)).toEqual(["كتب في 12"]);
});

test("a joining line that stretches a word is not a space", () => {
  const at = (str: string, x: number, width: number): Piece => ({ str, x, y: 0, width, size: 12 });
  const got = toLines([at("ر", 30, 5), at("س", 21, 9), at("\u000b", 18, 3), at("\u000b", 16, 3), at("م", 11, 5), at(" ", 6, 5), at("و", 1, 5)]);
  expect(got[0].text).toBe("رسم و");
});

test("the heading and number that repeat on every page are dropped", () => {
  const page = (n: number) => toLines([...line("الرحيق المختوم", 700), ...line(`نص الصفحة ${"ابتث"[n]}`, 400), ...line(String(n + 1), 20)]);
  expect(dropRunning([0, 1, 2, 3].map(page)).map((p) => p.length)).toEqual([1, 1, 1, 1]);
});

test("a paragraph that runs over the page break becomes one", () => {
  expect(joinPages(["بدأ الكلام", "ثم انتهى.\nفقرة ثانية."])).toEqual(["بدأ الكلام ثم انتهى.", "فقرة ثانية."]);
});

test("headings open chapters", () => {
  expect(toParts(["# باب", "كلام", "# فصل", "كلام آخر"]).map((p) => p.title)).toEqual(["باب", "فصل"]);
});
