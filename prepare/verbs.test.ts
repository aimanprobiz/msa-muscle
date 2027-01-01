import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, test } from "vitest";
import { tidy, tokenize } from "../src/prep/arabic";
import { nounFits, Words, type Explained } from "../src/prep/words";

const words = new Words(gunzipSync(readFileSync("src/tools/words.bin")).toString());

/** Each word of a sentence, explained with its neighbours as the app does it. */
function read(text: string): Record<string, string | undefined> {
  const toks = tokenize(text);
  const out: Record<string, string | undefined> = {};
  let prev: Explained | undefined;
  toks.forEach((t, i) => {
    const next = toks[i + 1], word = tidy(t.src);
    prev = words.explain(word, nounFits(prev, t.pre, word, next?.pre ?? t.post ?? "", next && words.explain(tidy(next.src))));
    out[word] = prev.entry?.kind;
  });
  return out;
}

test("common past verbs are not read as nouns", () => {
  const verbs = "ذَهَبَ فَذَهَبَ أَكَلَ تَرَكَ هَرَبَ طَلَبَ نَظَرَ عَرَضَ غَضِبَ فَرِحَ سَكَنَ حَكَمَ خَلَقَ ذَكَرَ حَدَثَ رَفَضَ تَبِعَ مَنَّ فَقَدَ خَلَقَهُ خَلَقَكُمْ ذَكَرَهُ كَتَبَ خَرَجَ".split(" ");
  expect(verbs.filter((v) => words.explain(tidy(v)).entry?.kind !== "past")).toEqual([]);
  expect(words.explain(tidy("ذَهَبَ")).entry?.gloss).toBe("go");
  expect(words.explain(tidy("تَرَكَ")).entry?.gloss).toBe("leave, quit");
});

test("a verb says who did it, by its sukun", () => {
  const who = (w: string) => words.explain(tidy(w)).entry?.who;
  expect(["فَعَلْتُ", "فَعَلْتَ", "فَعَلْتِ", "فَعَلَتْ", "أَكَلْنَا", "عَمِلْتُ", "وَصَلْتَ", "كَتَبَتِ"].map(who)).toEqual(["1us", "2ms", "2fs", "3fs", "1up", "1us", "2ms", "3fs"]);
  expect(["يَحْزَنْ", "يَكُنْ", "يُؤْمِنْ", "يُؤْمِنَّ"].map(who)).toEqual(["3ms", "3ms", "3ms", "3fp"]);
  expect(words.explain(tidy("أَوِ")).entry?.gloss).toBe("or");
});

test("the same spelling stays a noun where the sentence has one", () => {
  const noun = (text: string, word: string) => expect([text, read(text)[tidy(word)]]).toEqual([text, "noun"]);
  noun("وُلِدَ عَامَ الْفِيلِ", "عَامَ");
  noun("وُلِدَ عَامَ ٥٧١", "عَامَ");
  noun("لَا شَكَّ فِيهِ", "شَكَّ");
  noun("أَنَّ طَلَبَ الْعِلْمِ فَرِيضَةٌ", "طَلَبَ");
  noun("أَكَلَ مَالَ الْيَتِيمِ", "مَالَ");
  noun("ذَبَحَ وَلَدَهُ", "وَلَدَهُ");
  for (const w of ["مَالَهُ", "حَقَّهُ", "رَبَّ"]) expect([w, words.explain(tidy(w)).entry?.kind]).toEqual([w, "noun"]);
});

test("a verb stays a verb before its doer or object", () => {
  expect(read("ذَهَبَ الْوَلَدُ إِلَى الْمَدْرَسَةِ")[tidy("ذَهَبَ")]).toBe("past");
  expect(read("خَلَقَ السَّمَاوَاتِ وَالْأَرْضَ")[tidy("خَلَقَ")]).toBe("past");
  expect(read("طَلَبَ الْعِلْمَ")[tidy("طَلَبَ")]).toBe("past");
});
