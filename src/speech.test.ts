import { expect, test } from "vitest";
import type { Token } from "./book";
import { isVerse, pickVoice, spoken } from "./speech";

const t = (w: string, pre = " ", plain = w): Token => [pre, plain, w, 0];

test("a sentence is read with its pauses, and Quran words in a spelling that voices know", () => {
  expect(spoken([t("قَالَ", "«"), t("نَعَمْ", ": «"), t("ثُمَّ", "، ")])).toBe("قَالَ: نَعَمْ، ثُمَّ");
  expect(spoken([t("ٱلْكِتَٰبُ")]).normalize("NFC")).toBe("الْكِتَابُ");
  expect(spoken([t("وَيَٰقَوْمِ", " ", "و يا قوم")])).toBe("وَيَا قَوْمِ");
});

test("verses are known by their marks", () => {
  expect(isVerse([t("ٱلْكِتَٰبُ")])).toBe(true);
  expect(isVerse([t("هٰذَا"), t("الْكِتَابُ")])).toBe(false);
});

test("the best Arabic voice is chosen", () => {
  const v = (lang: string, name: string, localService = true) => ({ lang, name, localService });
  expect(pickVoice([v("en-US", "Sam"), v("arn-CL", "x")], true)).toBeUndefined();
  expect(pickVoice([v("ar_EG", "a"), v("ar-SA", "b")], true)!.name).toBe("b");
  const net = v("ar-SA", "Natural", false), own = v("ar-EG", "own");
  expect(pickVoice([own, net], true)!.name).toBe("Natural");
  expect(pickVoice([own, net], false)!.name).toBe("own");
});
