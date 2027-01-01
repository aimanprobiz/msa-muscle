import { expect, test } from "vitest";
import type { Entry } from "./book";
import { doneOf, meaningOf, pastOf, withS } from "./meaning";

const says = (e: Entry) => meaningOf(e)?.text;
const and: [string, string] = ["وَ", "and"], him: [string, string] = ["ه", "him, his, it"], them: [string, string] = ["هُم", "them, their"];

test("a verb says who did it and when", () => {
  expect(meaningOf({ gloss: "say", kind: "past", who: "3ms" })).toEqual({ text: "he said", basic: "to say" });
  expect(says({ gloss: "write", kind: "past", who: "1up" })).toBe("we wrote");
  expect(says({ gloss: "write", kind: "present", who: "3ms", before: [["سَ", "will"]] })).toBe("he will write");
  expect(says({ gloss: "worship", kind: "present", who: "3mp", mood: "nasb", before: [["لِ", "in order to"]] })).toBe("so that they worship");
  expect(says({ gloss: "to be", kind: "past", who: "3mp" })).toBe("they were");
  expect(says({ gloss: "write", kind: "present", who: "3fs" })).toBe("she (or: you) writes");
  expect(says({ gloss: "say", kind: "command", who: "2ms" })).toBe("say!");
});

test("a passive verb doesn't read as its opposite", () => {
  expect(meaningOf({ gloss: "command", kind: "past", passive: true, who: "3mp" })).toEqual({ text: "they were commanded", basic: "to command" });
  expect(says({ gloss: "send", kind: "present", passive: true, who: "3mp" })).toBe("they are sent");
  expect(says({ gloss: "give birth to", kind: "past", passive: true, who: "3ms" })).toBe("he was born");
});

test("the object goes where English has it", () => {
  expect(says({ gloss: "bring out", kind: "past", who: "3ms", after: [them] })).toBe("he brought them out");
  expect(says({ gloss: "give permission", kind: "past", who: "3ms", after: [them] })).toBe("he gave them permission");
  expect(says({ gloss: "hit, strike", kind: "past", who: "3ms", after: [him] })).toBe("he hit him/it, struck him/it");
});

test("nouns and small words take what is joined to them", () => {
  expect(says({ gloss: "house", kind: "noun", num: "s", after: [him] })).toBe("his/its house");
  expect(says({ gloss: "book", kind: "broken-plural", num: "p", before: [and, ["الـ", "the"]] })).toBe("and the book (plural)");
  expect(says({ gloss: "about, from", kind: "harf-jarr", after: [them] })).toBe("about / from them");
});

test("what can't be said with certainty stays as the dictionary has it", () => {
  expect(meaningOf({ gloss: "indeed", kind: "harf-nasb", after: [him] })).toEqual({ text: "indeed" });
  expect(meaningOf({ gloss: "go", kind: "past" })).toEqual({ text: "go" }); // nobody is named
  expect(meaningOf({ gloss: "the Most Merciful", kind: "name", before: [["الـ", "the"]] })).toEqual({ text: "the Most Merciful" });
  expect(meaningOf({ gloss: "in, by the name of", kind: "noun", before: [["بِ", "with, by, in"]] })).toEqual({ text: "in, by the name of" });
  expect(meaningOf({ gloss: "he said, my meaning", own: true, kind: "past", who: "3ms" })).toEqual({ text: "he said, my meaning" });
  expect(meaningOf({})).toBeUndefined();
});

test("English verbs take their endings", () => {
  expect(["stop", "visit", "carry", "play", "occur", "agree", "go", "fix"].map(pastOf)).toEqual(["stopped", "visited", "carried", "played", "occurred", "agreed", "went", "fixed"]);
  expect(["write", "drink", "love"].map(doneOf)).toEqual(["written", "drunk", "loved"]);
  expect(["go", "carry", "have", "teach", "see"].map(withS)).toEqual(["goes", "carries", "has", "teaches", "sees"]);
});
