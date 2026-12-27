import { expect, test } from "vitest";
import { mainOf, splitBook, type Book, type Chapter, type Token } from "./book";
import { geometryOf, isPoem, partAt, printed, sectionOf, sectionsOf } from "./pages";

const word = (e = -1): Token => ["", "كلمة", "كَلِمَةٌ", e];
const chapter = (words: number, more: Partial<Chapter> = {}): Chapter => ({ title: "باب", paras: [Array.from({ length: words }, () => word())], ...more });
const book = (chapters: Chapter[], more: Partial<Book> = {}): Book => ({ format: "msa-muscle-book", version: 1, id: "b", title: "كتاب", entries: [], chapters, ...more });
const cut = (b: Book) => sectionsOf(b).map((s) => [s.from, s.to]);

test("short chapters share pages, and a new part starts a page", () => {
  expect(cut(book([chapter(800), chapter(800), chapter(10)]))).toEqual([[0, 0], [0, 2], [2, 3]]);
  expect(cut(book([chapter(5, { part: "أ" }), chapter(5, { part: "ب" })]))).toEqual([[0, 0], [0, 1], [1, 2]]);
});

test("with smaller headings every chapter starts a page, and a long one is cut at a heading", () => {
  const b = book([chapter(10), chapter(0), chapter(2000, { sub: true }), chapter(600, { sub: true }), chapter(50, { sub: true }), chapter(10)]);
  expect(cut(b)).toEqual([[0, 0], [0, 1], [1, 4], [4, 5], [5, 6]]);
  expect(mainOf(b, 4)).toBe(1);
  expect(mainOf(b, 5)).toBe(5);
  expect(sectionOf(sectionsOf(b), 3)).toBe(2);
});

test("the chapters of a book made on the device are laid out one by one", () => {
  expect(cut(book([chapter(5), chapter(5)], { own: true }))).toEqual([[0, 0], [0, 1], [1, 2]]);
});

test("a part is named only where it starts", () => {
  const b = book([chapter(1), chapter(1, { part: "أ" }), chapter(1, { part: "أ" })]);
  expect([0, 1, 2].map((i) => partAt(b, i))).toEqual([undefined, "أ", undefined]);
});

test("each part of a split book keeps only its own word details", () => {
  const b = book([{ title: "١", paras: [[word(2), word(-1), word(2)]] }, { title: "٢", paras: [[word(0), word(2)]] }], { entries: [{ gloss: "a" }, { gloss: "b" }, { gloss: "c" }] });
  const { book: rest, parts } = splitBook(b);
  expect(rest.chapters.map((c) => [c.paras.length, c.words])).toEqual([[0, 3], [0, 2]]);
  expect(parts[0].entries).toEqual([{ gloss: "c" }]);
  expect(parts[0].paras![0].map((t) => t[3])).toEqual([0, -1, 0]);
  expect(parts[1].paras![0].map((t) => parts[1].entries![t[3]].gloss)).toEqual(["a", "c"]);
});

test("two pages side by side only where they fit", () => {
  expect(geometryOf({ width: 390, height: 700 }, 30)).toMatchObject({ sides: 1, paper: 376, peek: 14 });
  expect(geometryOf({ width: 1280, height: 700 }, 30).sides).toBe(2);
  expect(geometryOf({ width: 1024, height: 1200 }, 30).sides).toBe(1);
});

test("verses and poetry look as in print", () => {
  expect(printed("{قل}")).toBe("﴿قل﴾");
  const line = Array.from({ length: 8 }, () => word());
  expect(isPoem(line)).toBe(false);
  line[4] = ["... ", "كلمة", "كَلِمَةٌ", -1];
  expect(isPoem(line)).toBe(true);
});
