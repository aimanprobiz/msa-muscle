import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, test } from "vitest";
import { Words } from "../src/prep/words";

// Made by prepare/parity.py. Without it there is nothing to compare.
const file = new URL("parity.json", import.meta.url);

test.skipIf(!existsSync(file))("the app explains words exactly as prepare.py does", () => {
  const words = new Words(gunzipSync(readFileSync("src/tools/words.bin")).toString());
  const want: Record<string, [string, object | null, boolean]> = JSON.parse(readFileSync(file, "utf8"));
  const tidy = (e: object | null | undefined) =>
    e && Object.fromEntries(Object.entries(e).filter(([, v]) => v !== "" && v !== false && v !== null && v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)));
  const wrong: string[] = [];
  for (const [word, [shown, entry, doubt]] of Object.entries(want)) {
    const got = words.explain(word);
    const a = JSON.stringify([shown, tidy(entry) ?? null, doubt]), b = JSON.stringify([got.word, tidy(got.entry) ?? null, got.doubt]);
    if (a !== b) wrong.push(`${word}\n  python ${a}\n  app    ${b}`);
  }
  console.log(`${Object.keys(want).length} words, ${wrong.length} differ`);
  expect(wrong.slice(0, 8)).toEqual([]);
});
