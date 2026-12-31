import { expect, test } from "vitest";
import { meaningOf, readRoots } from "./roots";
import file from "./roots.txt?raw";

const roots = readRoots(file);

test("a common root has a meaning of its own, a rare one that of its basic verb", () => {
  expect(meaningOf(roots, ["ه", "د", "ي"])).toEqual({ text: "guiding; gift", basic: false });
  expect(meaningOf(readRoots("ضفر ~braid\n"), ["ض", "ف", "ر"])).toEqual({ text: "braid", basic: true });
  expect(meaningOf(roots, ["x"])).toBeUndefined();
});

test("the list reads the same with Windows line endings", () => {
  expect(readRoots(file.replace(/\r?\n/g, "\r\n"))).toEqual(roots);
});

test("every root is written once, with a short meaning", () => {
  const lines = file.trim().split("\n");
  expect(roots.size).toBe(lines.length);
  for (const [root, text] of roots) expect(/^[\u0621-\u064a]{3,4}$/.test(root) && text.length > 1 && text.length < 90, `${root} ${text}`).toBe(true);
});
