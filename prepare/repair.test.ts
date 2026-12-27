import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, test } from "vitest";
import { Repair } from "../src/prep/repair";
import { Words } from "../src/prep/words";

const repair = new Repair(new Words(gunzipSync(readFileSync("src/tools/words.bin")).toString()));

test("damaged text is repaired", () => {
  expect(repair.check(["الحم د لله الذي أرس ل رس وله باله دى ودين الح ق"]).text).toBe("الحمد لله الذي أرسل رسوله بالهدى ودين الحق");
  expect(repair.check(["العالم اإلسالمي"]).text).toBe("العالم الإسلامي");
});

test("good text stays as it is", () => {
  const text = "وبعد، فإن من دواعي الغبطة والسرور أن رابطة العالم الإسلامي أعلنت في شهر ربيع الأول.";
  expect(repair.check([text])).toEqual({ text, words: 15, unknown: [] });
});
