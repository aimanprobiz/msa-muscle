import "fake-indexeddb/auto";
import { expect, test } from "vitest";
import type { Entry, Token } from "./book";
import { dueWords, graded, keep, newWord, nextInterval, restore, savedIn, sentenceAt, setAllGone, today, wordId, type Saved } from "./saved";
import { listWords } from "./store";

const t = (w: string, pre = " "): Token => [pre, w, w, 0];
const verb: Entry = { lemma: "كَتَبَ", kind: "past", form: 1 };
const make = (w = "كتب", entry: Entry | undefined = verb) => newWord([t("قد", ""), t(w)], 1, entry, "Book", 1_000);
const answer = (w: Saved, ...days: [number, "forgot" | "hard" | "knew"][]) => days.reduce((x, [d, g]) => graded(x, g, d), w);

test("two tenses of a verb are one word, two verb forms are not", () => {
  expect(wordId(t("يكتب"), { ...verb, kind: "present" })).toBe(wordId(t("كتب"), verb));
  expect(wordId(t("كاتب"), { ...verb, form: 3 })).not.toBe(wordId(t("كتب"), verb));
  expect(wordId(t("غريب"))).toBe("غريب");
});

test("a sentence stops at punctuation and keeps the word's place", () => {
  const p = [t("ا", ""), t("ب"), t("ت"), t("ث", ". "), t("ج"), t("ح"), t("خ"), t("د"), t("ذ", ". "), t("ر")];
  const { sentence, hit } = sentenceAt(p, 5);
  expect(sentence.map((x) => x[1]).join("")).toBe("ثجحخد");
  expect(sentence[hit][1]).toBe("ح");
  const long = Array.from({ length: 60 }, (_, i) => t(String(i)));
  expect(sentenceAt(long, 30).sentence.length).toBeLessThan(20);
  expect(sentenceAt(long, 0).hit).toBe(0);
});

test("a known word comes back later each time, a forgotten one the same day and then tomorrow", () => {
  let w = answer(make(), [10, "knew"]);
  expect(w.due).toBe(13);
  w = answer(w, [13, "knew"]);
  expect(w.interval).toBe(8);
  expect(nextInterval(w, "hard", 21)).toBeLessThan(nextInterval(w, "knew", 21));
  w = answer(w, [21, "forgot"]);
  expect([w.due, w.ease]).toEqual([21, 2.35]);
  w = answer(w, [21, "knew"]);
  expect(w.due).toBe(22);
  for (let i = 0; i < 20; i++) w = answer(w, [w.due, "knew"]);
  expect(w.interval).toBe(365);
});

test("only words that are due and not removed are reviewed, oldest first", () => {
  const a = { ...make("ا"), id: "a", due: 5 }, b = { ...make("ب"), id: "b", due: 3 };
  expect(dueWords([a, b, { ...a, id: "c", gone: true }, { ...a, id: "d", due: 9 }], 5).map((w) => w.id)).toEqual(["b", "a"]);
});

test("the day changes at midnight on this device", () => {
  expect(today(new Date(2026, 0, 2, 0, 1)) - today(new Date(2026, 0, 1, 23, 59))).toBe(1);
});

test("a backup comes back, and the later change wins", async () => {
  const old = make(), learned = { ...graded(old, "knew", 10), updated: 2_000 };
  await keep(old);
  expect(await restore([learned])).toBe(1);
  expect((await listWords())[0].interval).toBe(3);
  expect(await restore([old])).toBe(0);
  expect((await listWords())[0].interval).toBe(3);
});

test("deleted words stay deleted when an older backup comes back, and can be undone", async () => {
  const a = { ...make("ا"), id: "del-a" }, b = { ...make("ب"), id: "del-b" };
  await keep(a);
  await keep(b);
  await setAllGone([a, b], true);
  const gone = async () => (await listWords()).filter((w) => w.id.startsWith("del-") && w.gone).length;
  expect(await gone()).toBe(2);
  expect(await restore([a, b])).toBe(0);
  await setAllGone([a, b], false);
  expect(await gone()).toBe(0);
});

test("a text knows its saved words, in every form, until they are deleted", () => {
  const entries: Entry[] = [{ lemma: "كِتَاب", kind: "noun" }];
  const paras: Token[][] = [[["", "كتاب", "كِتَابٌ", 0], [" ", "في", "فِي", -1], [" ", "الكتاب", "الْكِتَابِ", 0]], [[" ", "من", "مِنْ", -1]]];
  const book = newWord(paras[0], 0, entries[0], "Book"), without = newWord(paras[0], 1, undefined, "Book");
  expect(savedIn(paras, entries, [book])).toEqual(["0,2", ""]);
  expect(savedIn(paras, entries, [without])).toEqual(["1", ""]);
  expect(savedIn(paras, entries, [{ ...book, gone: true }])).toEqual(["", ""]);
});
