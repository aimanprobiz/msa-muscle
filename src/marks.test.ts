import "fake-indexeddb/auto";
import { expect, test } from "vitest";
import { inOrder, markId } from "./marks";
import { loadMarks, removeBook, saveMarks, type Mark } from "./store";

const mark = (chapter: number, para: number, word: number): Mark => ({ chapter, para, word, text: "كلمة", at: 1 });

test("bookmarks follow the text, not the time they were made", () => {
  expect(inOrder([mark(2, 0, 0), mark(0, 3, 1), mark(0, 3, 0), mark(0, 1, 9)]).map(markId)).toEqual(["0,1,9", "0,3,0", "0,3,1", "2,0,0"]);
});

test("bookmarks are kept for each book, and go with it", async () => {
  await saveMarks("a", [mark(0, 0, 4)]);
  await saveMarks("b", [mark(1, 0, 0)]);
  expect(await loadMarks("a")).toEqual([mark(0, 0, 4)]);
  await removeBook("a");
  expect(await loadMarks("a")).toEqual([]);
  expect(await loadMarks("b")).toHaveLength(1);
});
