import "fake-indexeddb/auto";
import { expect, test } from "vitest";
import { makeBackup, parseBackup, restoreBackup } from "./backup";
import { parseBook, type Book, type Token } from "./book";
import { keep, newWord } from "./saved";
import { listBooks, listWords, loadEdits, loadFixes, loadMarks, loadPart, loadPlace, loadSettings, putBook, removeBook, saveBook, saveEdits, saveFixes, saveMarks, savePlace, saveSettings, defaults, type Mark } from "./store";

const token: Token = ["", "كتاب", "كِتَابٌ", 0];
const file = (id: string): Book => ({ format: "msa-muscle-book", version: 1, id, title: id, entries: [{ gloss: "book" }], chapters: [{ title: "باب", paras: [[token, token]] }] });
const mark = (word: number): Mark => ({ chapter: 0, para: 0, word, text: "كتاب", at: 1 });
const text = async () => (await makeBackup()).text();

test("a backup brings back books, places, bookmarks, words and settings", async () => {
  await saveBook(file("a"));
  const own: Book = { ...file("mine"), own: true, entries: [], chapters: [{ title: "نص", paras: [], words: 2 }] };
  await putBook(own, [{ raw: ["ذهب الولد"] }], undefined, []);
  await savePlace("a", { chapter: 0, para: 0, word: 1 });
  await saveMarks("a", [mark(1)]);
  const fixes = { "0,0,1": { was: "كِتَابٌ", word: "كُتَّابٌ", gloss: "writers", at: 5 } };
  await saveFixes("a", fixes);
  const edits = { "0,0,0,1": { text: "Mine.", at: 5 } };
  await saveEdits("a", edits);
  await keep(newWord([token], 0, { gloss: "book" }, "a"));
  await saveSettings({ ...defaults, size: 40 });
  const place = await loadPlace("a");
  const made = await text();

  // the books are gone
  await removeBook("a");
  await removeBook("mine");
  expect(await restoreBackup(parseBackup(made))).toEqual({ words: 0, books: 2, updated: 0 });
  expect((await listBooks()).map((b) => b.id)).toEqual(["a", "mine"]);
  expect((await loadPart("a", 0))!.paras).toEqual([[token, token]]);
  expect((await loadPart("mine", 0))!.raw).toEqual(["ذهب الولد"]);
  expect(await loadPlace("a")).toEqual(place);
  expect(await loadMarks("a")).toEqual([mark(1)]);
  expect(await loadFixes("a")).toEqual(fixes);
  expect(await loadEdits("a")).toEqual(edits);
  expect(await restoreBackup(parseBackup(made))).toEqual({ words: 0, books: 0, updated: 0 });
});

test("a backup never takes away what is newer here", async () => {
  await saveMarks("a", [mark(0)]);
  const made = await text();
  await savePlace("a", { chapter: 0, para: 0, word: 0 });
  await saveMarks("a", [mark(1)]);
  await saveSettings({ ...defaults, size: 24 });
  const now = await loadPlace("a");
  expect((await restoreBackup(parseBackup(made))).updated).toBe(1);
  expect((await loadMarks("a")).map((m) => m.word)).toEqual([0, 1]);
  expect((await loadPlace("a"))!.at).toBeGreaterThanOrEqual(now!.at!);
  expect((await loadSettings()).size).toBe(24);
});

test("a backup of words from an earlier version still opens", async () => {
  const words = (await listWords()).map((w) => ({ ...w, updated: w.updated + 1 }));
  const old = JSON.stringify({ format: "msa-muscle-words", version: 1, words });
  expect(await restoreBackup(parseBackup(old))).toEqual({ words: words.length, books: 0, updated: 0 });
});

test("a wrong or damaged backup changes nothing", async () => {
  expect(() => parseBackup("{}")).toThrow("isn't a backup");
  expect(() => parseBackup("not json")).toThrow("isn't a backup");
  expect(() => parseBackup(JSON.stringify(file("a")))).toThrow("book file");
  const good = JSON.parse(await text());
  const bad = (change: (b: typeof good) => void) => { const b = structuredClone(good); change(b); return () => parseBackup(JSON.stringify(b)); };
  expect(bad((b) => (b.version = 2))).toThrow("newer version");
  expect(bad((b) => (b.words = [{ id: "x" }]))).toThrow("damaged");
  expect(bad((b) => b.books[0].parts.pop())).toThrow("damaged");
  expect(bad((b) => (b.books[0].parts[0].paras = [["x"]]))).toThrow("damaged");
  expect(bad((b) => (b.books[0].marks = [{}]))).toThrow("damaged");
  expect(bad((b) => (b.books[0].fixes = { x: {} }))).toThrow("damaged");
  expect(bad((b) => (b.books[0].edits = { x: { text: 1 } }))).toThrow("damaged");
  expect(bad((b) => delete b.books[0].edits)).not.toThrow();
  expect(bad((b) => delete b.books[0].fixes)).not.toThrow(); // from before there were corrections
});

test("a damaged book file is refused with the reason", () => {
  const bad = (chapters: unknown) => () => parseBook(JSON.stringify({ ...file("x"), chapters }));
  expect(bad([])).toThrow("no chapters");
  for (const c of [[null], [{ title: "باب" }], [{ title: "باب", paras: [null] }], [{ title: "باب", paras: [[["", "x"]]] }]]) expect(bad(c)).toThrow("damaged");
  expect(parseBook(JSON.stringify({ ...file("x"), own: true })).own).toBeUndefined();
  expect(parseBook(JSON.stringify(file("x"))).chapters).toHaveLength(1);
});
