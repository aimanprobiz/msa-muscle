import { expect, test } from "vitest";
import { cut, evenLight, findPage, flatten, isPage, straighten, WHOLE, type Corners } from "./photo";
import type { Grey } from "./scan";

const paint = (width: number, height: number, at: (x: number, y: number) => number): Grey => ({
  data: Uint8Array.from({ length: width * height }, (_, i) => at(i % width, Math.floor(i / width))), width, height,
});
/** Lines of "words" on paper, moved down by `bend`. */
const text = (bend: (x: number) => number) => (x: number, y: number) => {
  const v = y - bend(x);
  return x > 80 && x < 720 && v > 80 && v < 900 && v % 40 < 8 && (x + Math.floor(v / 40) * 37) % 70 < 55 ? 20 : 240;
};
/** The share of rows that are clean paper: high only when the lines are level. */
const clean = (p: Grey) => {
  let n = 0;
  for (let y = 0; y < p.height; y++) if (p.data.subarray(y * p.width, (y + 1) * p.width).every((v) => v > 200)) n++;
  return n / p.height;
};

test("a page on a darker table is found, also under a soft shadow", () => {
  const p = paint(300, 400, (x, y) => (x > 45 && x < 255 && y > 40 && y < 340 ? 230 : 90) * (1 - (0.5 * x) / 300));
  const got = findPage(p)!;
  const want = [[0.15, 0.1], [0.85, 0.1], [0.85, 0.85], [0.15, 0.85]];
  got.flat().forEach((v, i) => expect(v).toBeCloseTo(want.flat()[i], 1));
});

test("when no page stands out, nothing is claimed", () => {
  expect(findPage(paint(300, 400, (x, y) => ((x >> 4) + (y >> 4)) % 2 * 200))).toBeUndefined();
});

test("the page between the corners is cut out", () => {
  const p = paint(200, 200, (x, y) => (x >= 50 && x < 150 && y >= 50 && y < 150 ? 200 : 0));
  const got = cut(p, [[0.27, 0.27], [0.73, 0.27], [0.73, 0.73], [0.27, 0.73]]);
  expect(Math.abs(got.width - 92)).toBeLessThan(2);
  expect(Math.min(...got.data)).toBe(200);
  expect(cut(p, WHOLE)).toBe(p);
});

test("corners that cross don't make a page", () => {
  expect(isPage(WHOLE)).toBe(true);
  expect(isPage([[1, 0], [0, 0], [1, 1], [0, 1]] as Corners)).toBe(false);
});

test("a shadow goes and the letters stay", () => {
  const lines = text(() => 0);
  const got = evenLight(paint(800, 1000, (x, y) => lines(x, y) * (1 - (0.7 * x) / 800)));
  expect(got.data[500 * 800 + 780]).toBe(255);
  expect(got.data[500 * 800 + 20]).toBe(255);
  expect(Math.min(...got.data.subarray(484 * 800, 485 * 800))).toBeLessThan(60);
});

test("leaning and bent lines become level", () => {
  for (const bend of [(x: number) => 0.1 * (x - 400), (x: number) => 40 * ((x - 400) / 400) ** 2, (x: number) => 0.05 * (x - 400) + 30 * (1 - x / 800) ** 3]) {
    const p = paint(800, 1000, text(bend));
    expect(clean(straighten(p))).toBeGreaterThan(clean(p) + 0.2);
  }
});

test("an empty page stays empty", () => {
  expect(flatten(paint(400, 500, () => 180), WHOLE).data.every((v) => v === 255)).toBe(true);
});
