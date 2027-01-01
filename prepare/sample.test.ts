import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { parseBook } from "../src/book";
import { meaningOf } from "../src/meaning";

const book = parseBook(readFileSync("src/sample.json", "utf8"));

test("every word of the story on the welcome screen has a meaning", () => {
  const without = book.chapters.flatMap((c) => c.paras.flat()).filter((t) => !meaningOf(book.entries[t[3]])).map((t) => t[2]);
  expect(without).toEqual([]);
});

test("every paragraph of the story has its English, from the first word on", () => {
  for (const c of book.chapters) {
    expect(c.english).toHaveLength(c.paras.length);
    c.english!.forEach((p, i) => {
      expect(p[0][0]).toBe(0);
      expect(p.every(([at], k) => at < c.paras[i].length && (!k || at > p[k - 1][0]))).toBe(true);
    });
  }
});
