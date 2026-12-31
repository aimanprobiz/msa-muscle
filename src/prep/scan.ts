/**
 * Reads pages that are pictures. The marks of the tashkil confuse the letter reader, so a second picture is made
 * without them. Several readings of both are compared word by word, and the dictionary settles where they differ.
 */

/** A page in greys: one byte a dot, 0 is black. */
export interface Grey {
  data: Uint8Array;
  width: number;
  height: number;
}

export const toGrey = (rgba: Uint8ClampedArray, width: number, height: number): Grey => {
  const data = new Uint8Array(width * height);
  for (let i = 0, j = 0; i < data.length; i++, j += 4) data[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
  return { data, width, height };
};

/** The grey that best parts ink from paper (Otsu). */
function edge({ data }: Grey): number {
  const n = new Float64Array(256);
  for (const v of data) n[v]++;
  let all = 0;
  for (let v = 0; v < 256; v++) all += v * n[v];
  let count = 0, sum = 0, best = 0, at = 127;
  for (let v = 0; v < 256; v++) {
    count += n[v];
    sum += v * n[v];
    const rest = data.length - count;
    if (!count || !rest) continue;
    const d = sum / count - (all - sum) / rest;
    if (count * rest * d * d > best) [best, at] = [count * rest * d * d, v];
  }
  return at;
}

/** How far each dot of ink is from paper. */
function depths(ink: Uint8Array, w: number, h: number): Float32Array {
  const d = new Float32Array(w * h);
  const A = 0.955, B = 1.3693;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    if (!ink[i]) continue;
    if (!x || !y || x === w - 1 || y === h - 1) d[i] = A;
    else d[i] = Math.min(d[i - 1] + A, d[i - w] + A, d[i - w - 1] + B, d[i - w + 1] + B);
  }
  for (let y = h - 2; y > 0; y--) for (let x = w - 2, i = y * w + x; x > 0; x--, i--) {
    if (ink[i]) d[i] = Math.min(d[i], d[i + 1] + A, d[i + w] + A, d[i + w + 1] + B, d[i + w - 1] + B);
  }
  return d;
}

/** Every joined shape of ink: its number for each dot, and its box as left, top, right, bottom, ink. */
function shapes(ink: Uint8Array, w: number, h: number): { label: Int32Array; box: Int32Array; count: number } {
  const label = new Int32Array(w * h);
  const parent = [0];
  const root = (a: number) => {
    while (parent[a] !== a) a = parent[a] = parent[parent[a]];
    return a;
  };
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    if (!ink[i]) continue;
    let l = 0;
    const join = (o: number) => {
      if (!o) return;
      o = root(o);
      if (!l) l = o;
      else if (o !== l) l < o ? (parent[o] = l) : ((parent[l] = o), (l = o));
    };
    if (x) join(label[i - 1]);
    if (y) {
      if (x) join(label[i - w - 1]);
      join(label[i - w]);
      if (x < w - 1) join(label[i - w + 1]);
    }
    if (!l) parent.push((l = parent.length));
    label[i] = l;
  }
  const small = new Int32Array(parent.length);
  let count = 1;
  for (let a = 1; a < parent.length; a++) if (parent[a] === a) small[a] = count++;
  const box = new Int32Array(count * 5);
  for (let c = 0; c < count; c++) box[c * 5] = box[c * 5 + 1] = 1e9;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    if (!label[i]) continue;
    const c = (label[i] = small[root(label[i])]) * 5;
    if (x < box[c]) box[c] = x;
    if (y < box[c + 1]) box[c + 1] = y;
    if (x > box[c + 2]) box[c + 2] = x;
    if (y > box[c + 3]) box[c + 3] = y;
    box[c + 4]++;
  }
  return { label, box, count };
}

const TURNS = Array.from({ length: 18 }, (_, i) => [Math.cos((i * Math.PI) / 36), Math.sin((i * Math.PI) / 36)]);

/** The page without its tashkil, and the thickness of the pen. Dots of letters stay, since they are round and full. */
export function withoutMarks(page: Grey): { page: Grey; pen: number; marks: number } {
  const { width: w, height: h, data } = page;
  const dark = edge(page);
  const ink = new Uint8Array(w * h);
  const paper = new Float64Array(256);
  for (let i = 0; i < ink.length; i++) data[i] <= dark ? (ink[i] = 1) : paper[data[i]]++;
  const white = paper.indexOf(Math.max(...paper));
  const d = depths(ink, w, h);

  // the thickness along the middle of the strokes
  const ridge = new Uint32Array(512);
  let ridges = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) {
    const v = d[i];
    if (v > 1.5 && v >= d[i - 1] && v >= d[i + 1] && v >= d[i - w] && v >= d[i + w] && v >= d[i - w - 1] && v >= d[i - w + 1] && v >= d[i + w - 1] && v >= d[i + w + 1]) {
      ridge[Math.min(511, Math.round(v * 4))]++;
      ridges++;
    }
  }
  let pen = 0;
  for (let k = 0, n = 0; k < 512; k++) if ((n += ridge[k]) >= 0.75 * ridges) { pen = k / 2; break; }
  if (!ridges || pen < 3) return { page, pen, marks: 0 };

  const { label, box, count } = shapes(ink, w, h);
  const size = Float32Array.from({ length: count }, (_, c) => (c ? Math.max(box[c * 5 + 2] - box[c * 5], box[c * 5 + 3] - box[c * 5 + 1]) + 1 : 0));

  // Letters stand on the line. In each stretch of the page the line is where the big shapes have most ink.
  const step = Math.max(1, Math.round(4 * pen)), half = Math.round(35 * pen), thick = Math.max(1, Math.round(pen / 2));
  const cols = Math.ceil(w / step);
  const rows = Array.from({ length: cols }, () => new Float32Array(h));
  const sum = new Int32Array(w + 1);
  for (let y = 0; y < h; y++) {
    for (let x = 0, i = y * w; x < w; x++, i++) sum[x + 1] = sum[x] + (size[label[i]] > 4.2 * pen ? 1 : 0);
    for (let c = 0; c < cols; c++) rows[c][y] = sum[Math.min(w, c * step + half)] - sum[Math.max(0, c * step - half)];
  }
  const near = Math.round(6 * pen), far = Math.round(11 * pen), slack = Math.round(0.7 * pen);
  const onLine = rows.map((r) => {
    const s = new Float32Array(h);
    for (let y = 0, t = 0; y < h + thick; y++) {
      if (y < h) t += r[y];
      if (y > 2 * thick) t -= r[y - 2 * thick - 1];
      if (y >= thick) s[y - thick] = t / (2 * thick + 1);
    }
    const line = new Uint8Array(h);
    for (let y = 0; y < h; y++) {
      if (s[y] < 0.06 * 2 * half) continue;
      let top = true;
      for (let k = Math.max(0, y - far); top && k <= Math.min(h - 1, y + far); k++) if (s[k] * (Math.abs(k - y) <= near ? 1 : 0.6) > s[y]) top = false;
      if (top) line.fill(1, Math.max(0, y - slack), y + slack + 1);
    }
    return line;
  });

  const drop = new Uint8Array(count);
  let marks = 0;
  for (let c = 1; c < count; c++) {
    const [l, t, r, b, a] = box.subarray(c * 5, c * 5 + 5);
    if (size[c] > 5.2 * pen || a < 6) continue;
    const line = onLine[Math.min(cols - 1, Math.round((l + r) / 2 / step))];
    let stands = false;
    for (let y = t; y <= b; y++) if (line[y]) stands = true;
    if (stands) continue;
    let deep = 0;
    const xs: number[] = [], ys: number[] = [];
    for (let y = t; y <= b; y++) for (let x = l, i = y * w + l; x <= r; x++, i++) if (label[i] === c) {
      xs.push(x);
      ys.push(y);
      if (d[i] > deep) deep = d[i];
    }
    let area = Infinity, short = 1, long = 1;
    for (const [cos, sin] of TURNS) {
      let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
      for (let k = 0; k < xs.length; k++) {
        const u = xs[k] * cos + ys[k] * sin, v = ys[k] * cos - xs[k] * sin;
        if (u < u0) u0 = u;
        if (u > u1) u1 = u;
        if (v < v0) v0 = v;
        if (v > v1) v1 = v;
      }
      const p = u1 - u0 + 1, q = v1 - v0 + 1;
      if (p * q < area) [area, short, long] = [p * q, Math.min(p, q), Math.max(p, q)];
    }
    const full = 2 * deep;
    const dot = full >= 0.55 * pen && full >= 0.7 * short && a / area > 0.6 && (short / long > 0.62 || (short / long > 0.36 && full >= 0.85 * pen));
    if (!dot) marks += drop[c] = 1;
  }

  const out = data.slice();
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    if (!drop[label[i]]) continue;
    // with its soft edge, but not the edge of a letter beside it
    for (let v = Math.max(0, y - 2); v <= Math.min(h - 1, y + 2); v++) for (let u = Math.max(0, x - 2); u <= Math.min(w - 1, x + 2); u++) {
      const j = v * w + u;
      if (!ink[j] || drop[label[j]]) out[j] = white;
    }
  }
  return { page: { data: out, width: w, height: h }, pen, marks };
}

/** A smaller picture: each dot is the average of the ones it covers. */
export function shrink(p: Grey, by: number): Grey {
  if (by >= 1) return p;
  const width = Math.round(p.width * by), height = Math.round(p.height * by);
  const across = new Float32Array(width * p.height);
  const spread = (from: ArrayLike<number>, n: number, m: number, lines: number, at: (line: number, k: number) => number, put: (line: number, k: number, v: number) => void) => {
    const r = n / m;
    for (let k = 0; k < m; k++) {
      const a = k * r, b = Math.min(n, a + r);
      const i0 = Math.floor(a), i1 = Math.min(n - 1, Math.ceil(b) - 1);
      for (let l = 0; l < lines; l++) {
        let s = 0;
        for (let i = i0; i <= i1; i++) s += from[at(l, i)] * (Math.min(b, i + 1) - Math.max(a, i));
        put(l, k, s / (b - a));
      }
    }
  };
  spread(p.data, p.width, width, p.height, (l, i) => l * p.width + i, (l, k, v) => (across[l * width + k] = v));
  const data = new Uint8Array(width * height);
  spread(across, p.height, height, width, (l, i) => i * width + l, (l, k, v) => (data[k * width + l] = v + 0.5));
  return { data, width, height };
}

/** The picture as a file that the letter reader takes. */
export function toBmp({ data, width, height }: Grey): Uint8Array {
  const row = (width + 3) & ~3, start = 54 + 1024;
  const file = new Uint8Array(start + row * height);
  const v = new DataView(file.buffer);
  v.setUint16(0, 0x424d);
  v.setUint32(2, file.length, true);
  v.setUint32(10, start, true);
  v.setUint32(14, 40, true);
  v.setInt32(18, width, true);
  v.setInt32(22, height, true);
  v.setUint16(26, 1, true);
  v.setUint16(28, 8, true);
  v.setUint32(34, row * height, true);
  v.setUint32(46, 256, true);
  for (let i = 0; i < 256; i++) file.fill(i, 54 + 4 * i, 57 + 4 * i);
  for (let y = 0; y < height; y++) file.set(data.subarray(y * width, (y + 1) * width), start + (height - 1 - y) * row);
  return file;
}

/** One line of a page as it was read, with its place on the picture. */
export interface Seen {
  text: string;
  left: number;
  right: number;
  y: number;
  size: number;
  /** words on which the readings didn't agree */
  doubt?: string[];
}

const LETTERS = /[\u0621-\u063a\u0641-\u064a]+/;
const plain = (s: string) => s.normalize("NFKC").replace(/[\u0640\u064b-\u065f\u0670\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "");

/** What the letter reader writes for signs it doesn't know. */
const signs = (s: string) =>
  plain(s)
    .replace(/(^|\s)»(?=\s|$)/g, "$1،")
    .replace(/([\u0621-\u064a\])}])»(?=\s)/g, (m, c: string, at: number, all: string) => (all.lastIndexOf("«", at) > all.lastIndexOf("»", at - 1) ? m : `${c}،`))
    .replace(/»(?=\s*[؛،.])/g, "")
    .replace(/["'`|~^_*\\<>=+©®°]+/g, " ")
    .replace(/ +/g, " ")
    .trim();

const differ = (a: string, b: string): number => {
  if (a === b) return 0;
  let p = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const q = [i];
    for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    p = q;
  }
  return Math.min(1.99, (1.6 * p[b.length]) / Math.max(a.length, b.length));
};

/** For each word of one reading, the word of the other that stands in its place. */
export function matching(a: string[], b: string[]): (string | undefined)[] {
  const m = b.length + 1;
  const cost = new Float32Array((a.length + 1) * m);
  const way = new Uint8Array(cost.length);
  for (let i = 0; i <= a.length; i++) for (let j = 0; j < m; j++) {
    const k = i * m + j;
    if (!i || !j) {
      cost[k] = i + j;
      way[k] = i ? 1 : 2;
      continue;
    }
    cost[k] = cost[k - m] + 1;
    way[k] = 1;
    if (cost[k - 1] + 1 < cost[k]) [cost[k], way[k]] = [cost[k - 1] + 1, 2];
    if (cost[k - m - 1] < cost[k]) {
      const both = cost[k - m - 1] + differ(a[i - 1], b[j - 1]);
      if (both < cost[k]) [cost[k], way[k]] = [both, 3];
    }
  }
  const out: (string | undefined)[] = a.map(() => undefined);
  for (let i = a.length, j = b.length; i || j; ) {
    const step = way[i * m + j];
    if (step === 3) out[--i] = b[--j];
    else if (step === 1) i--;
    else j--;
  }
  return out;
}

const wordsOf = (lines: Seen[]) => lines.flatMap((l) => signs(l.text).split(" ").flatMap((t) => t.match(new RegExp(LETTERS, "g")) ?? []));

/** Old print writes ي without its dots, and the hamza is easily lost with the tashkil. */
function spelled(w: string, cost: (w: string) => number): string {
  let best = w, low = cost(w) - 1;
  const tries = [w.replace(/ى$/, "ي"), ...["أ", "إ"].map((a) => w.replace(/^((?:[وفبك]?ال)?|[وف](?=.{4}))ا/, `$1${a}`))];
  for (const t of tries) if (t !== w && cost(t) < low) [best, low] = [t, cost(t)];
  return best;
}

/** How strange a reading looks. */
export function strangeness(lines: Seen[], cost: (w: string) => number): number {
  const ws = wordsOf(lines);
  return ws.length ? ws.reduce((n, w) => n + Math.min(40, cost(w)), 0) / ws.length : Infinity;
}

const AGREE = 6;

/** How each page is read: with its tashkil or without, how thick the pen is in the picture, and by which letters. */
const LOOKS = [["page", 3.8, 0], ["page", 2.8, 1], ["clean", 5.4, 0], ["clean", 3.8, 1]] as const;

export function look(page: Grey, read: (page: Grey, letters: number) => Seen[]): Seen[][] {
  const { page: clean, pen } = withoutMarks(page);
  return LOOKS.map(([which, thick, letters]) => read(shrink(which === "page" ? page : clean, pen ? thick / pen : 0.5), letters));
}

/** A reading can miss a whole line, mostly under heavy tashkil. Add the lines that only another reading has. */
function complete(base: Seen[], others: Seen[][], cost: (w: string) => number): Seen[] {
  const out = [...base];
  const tall = base.map((l) => l.size).sort((a, b) => a - b)[base.length >> 1] ?? 0;
  for (const o of others) for (const l of o) {
    const ws = wordsOf([l]);
    if (ws.length < 2 || strangeness([l], cost) > 16 || out.some((b) => Math.abs(b.y - l.y) < 0.6 * Math.max(tall, l.size) && b.left < l.right && l.left < b.right)) continue;
    const at = out.findIndex((b) => b.y > l.y);
    out.splice(at < 0 ? out.length : at, 0, l);
  }
  return out;
}

/** Compare readings of one page. The lines of the least strange one are kept. */
export function settle(readings: Seen[][], cost: (w: string) => number): Seen[] {
  const score = (r: Seen[]) => strangeness(r, cost);
  const first = readings.reduce((a, b) => (score(b) < score(a) ? b : a));
  const base = complete(first, readings.filter((r) => r !== first), cost);
  const mine = wordsOf(base);
  const others = readings.filter((r) => r !== first).map((r) => matching(mine, wordsOf(r)));
  let at = 0;
  return base.map((l) => {
    const doubt: string[] = [];
    const text = signs(l.text).replace(new RegExp(LETTERS, "g"), (w) => {
      const votes = new Map([[w, 1.2]]);
      for (const o of others) {
        const v = o[at];
        if (v) votes.set(v, (votes.get(v) ?? 0) + 1);
      }
      at++;
      let best = w, high = -Infinity;
      for (const [v, n] of votes) if (n * AGREE - cost(v) > high) [best, high] = [v, n * AGREE - cost(v)];
      const word = spelled(best, cost);
      if ((votes.get(best) ?? 0) < 2) doubt.push(word);
      return word;
    });
    return { ...l, text, doubt };
  });
}
