import type { Grey } from "./scan";

/**
 * Makes a photo of a page look like a scan: cuts the page out, evens the light, and straightens the lines,
 * which lean and bend in a photo of a book. Places in the photo are shares of its width and height.
 */

export type Spot = [x: number, y: number];
/** The corners of the page: top left, top right, bottom right, bottom left. */
export type Corners = [Spot, Spot, Spot, Spot];
export const WHOLE: Corners = [[0, 0], [1, 0], [1, 1], [0, 1]];

/** The most (or least) of the dots around each dot, `r` to each side. */
function around(p: Grey, r: number, most: boolean): Grey {
  const { width: w, height: h } = p;
  const pick = most ? Math.max : Math.min;
  const half = new Uint8Array(w * h), data = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = p.data[y * w + x];
    for (let u = Math.max(0, x - r); u <= Math.min(w - 1, x + r); u++) v = pick(v, p.data[y * w + u]);
    half[y * w + x] = v;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = half[y * w + x];
    for (let u = Math.max(0, y - r); u <= Math.min(h - 1, y + r); u++) v = pick(v, half[u * w + x]);
    data[y * w + x] = v;
  }
  return { data, width: w, height: h };
}

/**
 * Where the page is in a small picture of the photo, or nothing when that isn't clear. Paper is what can be reached
 * from the middle without a sudden change of light: a shadow comes slowly, the edge of a page doesn't.
 */
export function findPage(small: Grey): Corners | undefined {
  const { width: w, height: h } = small;
  const r = Math.max(2, Math.round(Math.min(w, h) / 60));
  const { data } = around(around(small, r, true), r, false); // the letters are gone
  const inside = new Uint8Array(w * h);
  const todo: number[] = [];
  for (const [x, y] of [[0.5, 0.5], [0.4, 0.35], [0.6, 0.65], [0.6, 0.35], [0.4, 0.65]]) {
    const i = Math.round(y * h) * w + Math.round(x * w);
    if (!inside[i]) todo.push(i);
    inside[i] = 1;
  }
  let area = todo.length;
  while (todo.length) {
    const i = todo.pop()!, x = i % w;
    const step = (j: number) => {
      if (inside[j] || Math.abs(data[j] - data[i]) > 2 + 0.05 * data[i]) return;
      inside[j] = 1;
      area++;
      todo.push(j);
    };
    if (x) step(i - 1);
    if (x < w - 1) step(i + 1);
    if (i >= w) step(i - w);
    if (i < w * (h - 1)) step(i + w);
  }
  const best = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(() => ({ v: -Infinity, x: 0, y: 0 }));
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    if (!inside[i]) continue;
    [-x - y, x - y, x + y, y - x].forEach((v, k) => v > best[k].v && (best[k] = { v, x, y }));
  }
  const quad = best.map(({ x, y }) => [x / (w - 1), y / (h - 1)] as Spot) as Corners;
  const size = Math.abs(quad.reduce((n, [x, y], i) => n + x * quad[(i + 1) % 4][1] - quad[(i + 1) % 4][0] * y, 0)) / 2;
  const share = area / (w * h);
  return size < 0.2 || share / size < 0.8 || share / size > 1.2 ? undefined : quad;
}

/** Whether the corners make a page that can be cut out: no side crosses another, and it isn't tiny. */
export const isPage = (c: Corners) => c.every(([x, y], i) => {
  const [ax, ay] = c[(i + 1) % 4], [bx, by] = c[(i + 2) % 4];
  return (ax - x) * (by - ay) - (ay - y) * (bx - ax) > 0.01;
});

/** The page between the corners, seen from straight above. */
export function cut(p: Grey, corners: Corners): Grey {
  if (corners.every((c, i) => c[0] === WHOLE[i][0] && c[1] === WHOLE[i][1])) return p;
  const { width: w, height: h, data: from } = p;
  const [a, b, c, d] = corners.map(([x, y]) => [x * (w - 1), y * (h - 1)]);
  const far = (s: number[], t: number[]) => Math.hypot(s[0] - t[0], s[1] - t[1]);
  const width = Math.max(8, Math.round(Math.max(far(a, b), far(d, c)))), height = Math.max(8, Math.round(Math.max(far(a, d), far(b, c))));
  // from the unit square to the four corners (Heckbert)
  const sx = a[0] - b[0] + c[0] - d[0], sy = a[1] - b[1] + c[1] - d[1];
  const x1 = b[0] - c[0], x2 = d[0] - c[0], y1 = b[1] - c[1], y2 = d[1] - c[1];
  const den = x1 * y2 - x2 * y1;
  const g = (sx * y2 - x2 * sy) / den, k = (x1 * sy - sx * y1) / den;
  const ax = b[0] - a[0] + g * b[0], bx = d[0] - a[0] + k * d[0], ay = b[1] - a[1] + g * b[1], by = d[1] - a[1] + k * d[1];
  const data = new Uint8Array(width * height);
  for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i++) {
    const u = x / (width - 1), v = y / (height - 1), z = g * u + k * v + 1;
    data[i] = dot(from, w, h, (ax * u + bx * v + a[0]) / z, (ay * u + by * v + a[1]) / z);
  }
  return { data, width, height };
}

/** The grey between four dots. */
function dot(from: Uint8Array, w: number, h: number, x: number, y: number): number {
  x = Math.min(w - 1.001, Math.max(0, x));
  y = Math.min(h - 1.001, Math.max(0, y));
  const i = (y | 0) * w + (x | 0), s = x - (x | 0), t = y - (y | 0);
  return (from[i] * (1 - s) + from[i + 1] * s) * (1 - t) + (from[i + w] * (1 - s) + from[i + w + 1] * s) * t + 0.5;
}

/** Shadows go: every dot is measured against the paper around it. */
export function evenLight(p: Grey): Grey {
  const { width: w, height: h } = p;
  const tile = Math.max(8, Math.round(Math.min(w, h) / 40));
  const cols = Math.ceil(w / tile), rows = Math.ceil(h / tile);
  const paper = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const n = new Uint32Array(256);
    let all = 0;
    for (let y = r * tile; y < Math.min(h, (r + 1) * tile); y += 2) for (let x = c * tile; x < Math.min(w, (c + 1) * tile); x += 2) { n[p.data[y * w + x]]++; all++; }
    let v = 255;
    for (let left = 0.15 * all; v > 0 && (left -= n[v]) > 0; ) v--;
    paper[r * cols + c] = v;
  }
  const usual = [...paper].sort((a, b) => a - b)[Math.floor(0.8 * paper.length)];
  const smooth = new Grid(paper.map((_, i) => {
    const r = Math.floor(i / cols), c = i % cols, near: number[] = [];
    for (let y = Math.max(0, r - 1); y <= Math.min(rows - 1, r + 1); y++) for (let x = Math.max(0, c - 1); x <= Math.min(cols - 1, c + 1); x++) near.push(paper[y * cols + x]);
    return near.sort((a, b) => a - b)[near.length >> 1];
  }), cols, rows);
  const data = new Uint8Array(w * h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const light = smooth.at((x + 0.5) / tile - 0.5, (y + 0.5) / tile - 0.5);
    // what is much darker than the rest isn't paper but what lies around it
    data[i] = light < 0.2 * usual ? 255 : Math.min(255, Math.max(0, (p.data[i] / light - 0.15) * 370));
  }
  return { data, width: w, height: h };
}

class Grid {
  constructor(private v: Float32Array, private cols: number, private rows: number) {}
  at(x: number, y: number): number {
    x = Math.min(this.cols - 1, Math.max(0, x));
    y = Math.min(this.rows - 1, Math.max(0, y));
    const c = Math.min(this.cols - 1, (x | 0) + 1), r = Math.min(this.rows - 1, (y | 0) + 1), s = x - (x | 0), t = y - (y | 0);
    const a = (y | 0) * this.cols, b = r * this.cols;
    return (this.v[a + (x | 0)] * (1 - s) + this.v[a + c] * s) * (1 - t) + (this.v[b + (x | 0)] * (1 - s) + this.v[b + c] * s) * t;
  }
}

/** Dark areas that reach in from the edge are the table, a finger or the next page. */
export function clearEdges(p: Grey): Grey {
  const by = Math.max(1, Math.round(Math.min(p.width, p.height) / 500));
  const w = Math.floor(p.width / by), h = Math.floor(p.height / by);
  const dark = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0;
    for (let v = 0; v < by; v++) for (let u = 0; u < by; u++) s += p.data[(y * by + v) * p.width + x * by + u];
    if (s < 215 * by * by) dark[y * w + x] = 1;
  }
  const todo: number[] = [];
  const take = (i: number) => { if (dark[i] === 1) { dark[i] = 2; todo.push(i); } };
  for (let x = 0; x < w; x++) { take(x); take((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { take(y * w); take(y * w + w - 1); }
  while (todo.length) {
    const i = todo.pop()!, x = i % w;
    if (x) take(i - 1);
    if (x < w - 1) take(i + 1);
    if (i >= w) take(i - w);
    if (i < w * (h - 1)) take(i + w);
  }
  const data = p.data.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (dark[y * w + x] !== 2) continue;
    for (let v = Math.max(0, (y - 1) * by); v < Math.min(p.height, (y + 2) * by); v++) data.fill(255, v * p.width + Math.max(0, (x - 1) * by), v * p.width + Math.min(p.width, (x + 2) * by));
  }
  return { data, width: p.width, height: p.height };
}

/** Lines of text become level. The page is followed from its middle to both sides in narrow strips, each laid against those before it. */
export function straighten(p: Grey): Grey {
  const by = Math.max(1, p.width / 800);
  const w = Math.floor(p.width / by), h = Math.floor(p.height / by);
  const STRIP = 32, strips = Math.floor(w / STRIP);
  if (strips < 6 || h < 60) return p;
  const ink = new Float32Array(w * h);
  for (let y = 0; y < p.height; y++) {
    const r = Math.min(h - 1, (y / by) | 0) * w;
    for (let x = 0; x < p.width; x++) ink[r + Math.min(w - 1, (x / by) | 0)] += 255 - p.data[y * p.width + x];
  }

  // first the lean of the whole page
  let lean = 0, most = -1;
  const sharp = (slope: number) => {
    const sum = new Float32Array(h);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      if (!ink[i]) continue;
      const t = Math.round(y - slope * (x - w / 2));
      if (t >= 0 && t < h) sum[t] += ink[i];
    }
    let n = 0;
    for (let y = 1; y < h; y++) n += (sum[y] - sum[y - 1]) ** 2;
    return n;
  };
  const steps = (from: number, to: number, step: number) => {
    for (let s = from; s <= to + 1e-9; s += step) {
      const v = sharp(s);
      if (v > most) [most, lean] = [v, s];
    }
  };
  steps(-0.24, 0.24, 0.015);
  steps(lean - 0.012, lean + 0.012, 0.003);

  // how much ink each row of a strip has, against the usual
  const rows = Array.from({ length: strips }, (_, k) => {
    const sum = new Float32Array(h);
    for (let y = 0; y < h; y++) for (let x = k * STRIP; x < (k + 1) * STRIP; x++) sum[y] += ink[y * w + x];
    const soft = sum.map((_, y) => ((sum[y - 1] ?? 0) + 2 * sum[y] + (sum[y + 1] ?? 0)) / 4);
    const wide = 25;
    let run = 0;
    const out = new Float32Array(h);
    for (let y = -wide; y < h; y++) {
      run += (soft[y + wide] ?? 0) - (soft[y - wide - 1] ?? 0);
      if (y >= 0) out[y] = soft[y] - run / (2 * wide + 1);
    }
    return out;
  });
  const norm = (r: Float32Array) => Math.sqrt(r.reduce((n, v) => n + v * v, 0));
  const usual = rows.map(norm).sort((a, b) => a - b)[strips >> 1];

  // each strip is moved by a + b * t, where t runs from -½ at the top to ½ at the bottom
  const moves: [number, number][] = Array.from({ length: strips }, () => [0, 0]);
  const moved = (r: Float32Array, a: number, b: number) => {
    const out = new Float32Array(h);
    for (let y = 0; y < h; y++) out[y] = r[Math.round(y + a + b * (y / h - 0.5))] ?? 0;
    return out;
  };
  const middle = strips >> 1;
  const centre = (k: number) => (k + 0.5) * STRIP - w / 2;
  moves[middle] = [lean * centre(middle), 0];
  for (const way of [1, -1]) {
    let model = moved(rows[middle], ...moves[middle]);
    let slope: [number, number] = [way * lean * STRIP, 0];
    for (let k = middle + way; k >= 0 && k < strips; k += way) {
      const [a0, b0] = [moves[k - way][0] + slope[0], moves[k - way][1] + slope[1]];
      let best = -Infinity, at: [number, number] = [a0, b0];
      const size = norm(rows[k]), against = norm(model);
      if (size > 0.3 * usual && against) {
        for (let da = -7; da <= 7; da++) for (let db = -12; db <= 12; db += 2) {
          let s = 0;
          for (let y = 0; y < h; y++) if (model[y]) s += model[y] * (rows[k][Math.round(y + a0 + da + (b0 + db) * (y / h - 0.5))] ?? 0);
          const v = s / (size * against) - 0.0015 * da * da - 0.0005 * db * db;
          if (v > best) [best, at] = [v, [a0 + da, b0 + db]];
        }
        // the paper bends slowly
        slope = [0.6 * slope[0] + 0.4 * (at[0] - moves[k - way][0]), 0.8 * slope[1] + 0.2 * (at[1] - moves[k - way][1])];
        const now = moved(rows[k], ...at);
        model = model.map((v, y) => 0.75 * v + 0.6 * now[y]);
      } else slope = [slope[0], 0.5 * slope[1]];
      moves[k] = at;
    }
  }
  const even = moves.map((_, k) => [0, 1].map((j) => {
    let s = 0, n = 0;
    for (const [o, g] of [[-2, 1], [-1, 2], [0, 3], [1, 2], [2, 1]]) if (moves[k + o] && moves[k - o]) { s += g * moves[k + o][j]; n += g; }
    return s / n;
  }));
  const reach = Math.max(...even.map(([a, b]) => Math.abs(a) + Math.abs(b) / 2));
  if (reach < 1) return p;
  const data = new Uint8Array(p.data.length).fill(255);
  const { width, height } = p;
  for (let x = 0; x < width; x++) {
    const s = Math.min(strips - 1, Math.max(0, x / by / STRIP - 0.5)), k = Math.min(strips - 2, s | 0), f = s - k;
    const a = even[k][0] * (1 - f) + even[k + 1][0] * f, b = even[k][1] * (1 - f) + even[k + 1][1] * f;
    for (let y = 0; y < height; y++) {
      const v = y + by * (a + b * (y / height - 0.5));
      if (v < 0 || v >= height - 1) continue;
      const i = (v | 0) * width + x, t = v - (v | 0);
      data[y * width + x] = p.data[i] * (1 - t) + p.data[i + width] * t + 0.5;
    }
  }
  return { data, width, height };
}

/** The photo as if the page had been scanned. */
export const flatten = (photo: Grey, corners: Corners): Grey => straighten(clearEdges(evenLight(cut(photo, corners))));
