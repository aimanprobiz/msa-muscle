import { expect, test } from "vitest";
import { matching, settle, shrink, toBmp, withoutMarks, type Grey, type Seen } from "./scan";

const known: Record<string, number> = { "ذهب": 6, "الولد": 7, "إلى": 3, "الى": 12, "المدرسة": 7, "في": 3, "البيت": 7, "كتاب": 6, "جديد": 7, "قرأ": 6, "الطالب": 7 };
const cost = (w: string) => known[w] ?? 40;
const line = (text: string, y = 0): Seen => ({ text, y, left: 0.1, right: 0.9, size: 0.04 });
const texts = (r: Seen[]) => r.map((l) => l.text);

test("the dictionary settles a word that was read in several ways", () => {
  const got = settle([[line("ذهب الوند إلى المدرسة")], [line("ذهب الولد إلى المدرسه")], [line("ذهب الولد إلى المدرسة")]], cost);
  expect(texts(got)).toEqual(["ذهب الولد إلى المدرسة"]);
});

test("a word that only one reading has is marked as doubtful", () => {
  const [l] = settle([[line("ذهب الوند")], [line("ذهب الولذ")], [line("ذهب الواد")]], cost);
  expect(l.doubt).toHaveLength(1);
});

test("a line that one reading missed is put back in its place", () => {
  const a = [line("ذهب الولد", 0.1), line("قرأ الطالب", 0.3)];
  const b = [line("ذهب الولد", 0.1), line("كتاب جديد في البيت", 0.2), line("قرأ الطلب", 0.3)];
  expect(texts(settle([a, b], cost))).toEqual(["ذهب الولد", "كتاب جديد في البيت", "قرأ الطالب"]);
});

test("a lost hamza and an undotted ya are spelled out", () => {
  expect(texts(settle([[line("ذهب الى البيت فى")]], cost))).toEqual(["ذهب إلى البيت في"]);
  // but باب doesn't become بإب, however likely the dictionary finds it
  expect(texts(settle([[line("ذهب باب")]], (w) => (w === "بإب" ? 3 : cost(w))))).toEqual(["ذهب باب"]);
});

test("a comma that was read as a closing quote is a comma again", () => {
  expect(texts(settle([[line("ذهب الولد» إلى البيت")]], cost))).toEqual(["ذهب الولد، إلى البيت"]);
  expect(texts(settle([[line("ذهب «الولد» إلى البيت")]], cost))).toEqual(["ذهب «الولد» إلى البيت"]);
});

test("words are matched around a missing one", () => {
  expect(matching(["ذهب", "الولد", "البيت"], ["ذهب", "البيت"])).toEqual(["ذهب", undefined, "البيت"]);
});

/** A white page with black boxes: left, top, width, height. */
function draw(width: number, height: number, boxes: number[][]): Grey {
  const data = new Uint8Array(width * height).fill(255);
  for (const [l, t, w, h] of boxes) for (let y = t; y < t + h; y++) data.fill(0, y * width + l, y * width + l + w);
  return { data, width, height };
}

test("strokes above the letters go, and their dots stay", () => {
  const letters = [[40, 100, 300, 10], [40, 60, 10, 50], [330, 60, 10, 50], [400, 100, 200, 10], [400, 60, 10, 50]];
  const page = draw(700, 200, [...letters, [120, 75, 10, 10], [200, 72, 26, 6]]);
  const { page: clean, marks } = withoutMarks(page);
  const at = (x: number, y: number) => clean.data[y * 700 + x];
  expect(marks).toBe(1);
  expect(at(212, 74)).toBe(255);
  expect(at(125, 80)).toBe(0);
  expect(at(100, 105)).toBe(0);
});

test("a smaller picture keeps its greys, and becomes a file", () => {
  const p = shrink(draw(8, 8, [[0, 0, 4, 8]]), 0.5);
  expect([p.width, p.height, p.data[0], p.data[3]]).toEqual([4, 4, 0, 255]);
  const f = toBmp(p);
  expect(String.fromCharCode(f[0], f[1])).toBe("BM");
  expect(f.length).toBe(54 + 1024 + 16);
});
