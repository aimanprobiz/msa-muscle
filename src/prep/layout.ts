/** Turn the loose pieces of text on a PDF page into lines and paragraphs, right to left. */

export interface Piece {
  str: string;
  x: number;
  y: number;
  width: number;
  size: number;
}

export interface Line {
  text: string;
  left: number;
  right: number;
  y: number;
  size: number;
}

const ARABIC = /[\u0600-\u06ff\ufb50-\ufdff\ufe70-\ufefe]/;

/** Plain letters only: joined shapes, stretching lines, vowel marks and Persian keyboard letters are normalised. */
export function normalise(s: string): string {
  return s
    .replace(/[\ufe70-\ufe7f]/g, "") // vowel marks in their joined shapes
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff\u00ad]/g, "")
    .replace(/[\u0610-\u061a\u0640\u064b-\u0652\u0656-\u065f\u0670\u06d6-\u06ed]/g, "")
    .replace(/[\u0653-\u0655]/g, "")
    .replace(/[یېۍ]/g, "ي")
    .replaceAll("ک", "ك")
    .replace(/[ھہە]/g, "ه")
    .replace(/[\s\u00a0]+/g, " ");
}

const median = (xs: number[]) => (xs.length ? [...xs].sort((a, b) => a - b)[xs.length >> 1] : 0);
const at = (xs: number[], part: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * part))];

export function toLines(pieces: Piece[]): Line[] {
  const rows: { y: number; size: number; items: Piece[] }[] = [];
  const clean = pieces
    // A shape with no text of its own, often the joining line that stretches a word, still fills its place.
    // Mirrored text has a negative width and starts at its right edge.
    .map((p) => ({ ...p, str: normalise(p.str), x: Math.min(p.x, p.x + p.width), width: Math.abs(p.width) }))
    .filter((p) => p.size > 0 && !(p.str === " " && p.width <= 0))
    .sort((a, b) => b.y - a.y);
  // small raised pieces join the line they sit on
  for (const p of clean) {
    const row = rows.find((r) => Math.abs(r.y - p.y) < 0.45 * Math.max(r.size, p.size));
    if (!row) rows.push({ y: p.y, size: p.size, items: [p] });
    else {
      row.items.push(p);
      if (p.size > row.size) [row.y, row.size] = [p.y, p.size];
    }
  }
  return rows
    .map(({ y, size, items }) => {
      const rtl = items.some((p) => ARABIC.test(p.str));
      items.sort((a, b) => (rtl ? b.x + b.width - (a.x + a.width) || b.x - a.x : a.x - b.x));
      if (rtl) {
        // numbers and Latin words inside the line keep their own direction
        const ltr = (p: Piece) => /[0-9A-Za-z\u0660-\u0669]/.test(p.str) && !/[\u0621-\u064a]/.test(p.str);
        for (let i = 0; i < items.length; i++) {
          if (!ltr(items[i])) continue;
          let j = i;
          while (j + 1 < items.length && (ltr(items[j + 1]) || (!ARABIC.test(items[j + 1].str) && items[j + 2] && ltr(items[j + 2])))) j++;
          items.splice(i, j - i + 1, ...items.slice(i, j + 1).reverse());
          i = j;
        }
      }
      let text = "";
      let last: Piece | undefined;
      for (const p of items) {
        if (last) {
          const gap = Math.max(last.x - (p.x + p.width), p.x - (last.x + last.width));
          if (gap > 0.16 * size && !text.endsWith(" ") && !p.str.startsWith(" ")) text += " ";
        }
        text += p.str;
        last = p;
      }
      const solid = items.filter((p) => p.str.trim());
      return {
        text: text.replace(/ +/g, " ").replace(/([0-9\u0660-\u0669] ?)ه(?![\u0621-\u064a])/g, "$1هـ").replace(/ ([،؛:.؟!»)])/g, "$1").trim(),
        left: Math.min(...solid.map((p) => p.x)),
        right: Math.max(...solid.map((p) => p.x + p.width)),
        y,
        size,
      };
    })
    .filter((l) => l.text)
    .sort((a, b) => b.y - a.y);
}

const skeleton = (s: string) => s.replace(/[0-9\u0660-\u0669\s.\-–—|/()[\]]+/g, "");

/** Drop page numbers and the heading that repeats on every page. */
export function dropRunning(pages: Line[][]): Line[][] {
  const seen = new Map<string, number>();
  const edges = (p: Line[]) => [...new Set([0, 1, p.length - 2, p.length - 1])].filter((i) => i >= 0 && i < p.length);
  for (const p of pages) for (const k of new Set(edges(p).map((i) => skeleton(p[i].text)))) seen.set(k, (seen.get(k) ?? 0) + 1);
  const often = Math.max(3, pages.length * 0.15);
  return pages.map((p) => {
    const drop = new Set(edges(p).filter((i) => {
      const k = skeleton(p[i].text);
      const outer = i === 0 || i === p.length - 1;
      return (!k && outer) || (k && (seen.get(k) ?? 0) >= often);
    }));
    return p.filter((_, i) => !drop.has(i));
  });
}

export interface Shape {
  left: number;
  right: number;
  size: number;
  gap: number;
  /** the letter sizes can be trusted. In the hidden text of a scan they jump from line to line. */
  steady: boolean;
}

/** The usual text block of the book. */
export function shapeOf(pages: Line[][]): Shape {
  const lines = pages.flat().filter((l) => l.text.length > 12);
  if (!lines.length) return { left: 0, right: 1, size: 1, gap: 1, steady: true };
  const gaps = pages.flatMap((p) => p.slice(1).map((l, i) => p[i].y - l.y)).filter((g) => g > 0);
  const size = median(lines.map((l) => l.size));
  const steady = lines.filter((l) => l.size > 1.08 * size).length <= 0.2 * lines.length;
  return { left: at(lines.map((l) => l.left), 0.1), right: at(lines.map((l) => l.right), 0.9), size, gap: median(gaps), steady };
}

/** Lines to paragraphs. A line starting with "# " is a heading and opens a chapter. */
export function toParagraphs(lines: Line[], s: Shape): string[] {
  const out: string[] = [];
  const width = s.right - s.left;
  let prev: Line | undefined;
  let heading = false;
  for (const l of lines) {
    const count = l.text.split(" ").length;
    const big = s.steady && ((l.size > 1.17 * s.size && count <= 12) || (l.size > 1.08 * s.size && count <= 8 && !/[.،؛:]$/.test(l.text)));
    const short = prev && prev.left > s.left + 0.1 * width;
    const indented = l.right < s.right - 0.02 * width && prev && prev.right > l.right + 0.02 * width;
    const apart = prev && prev.y - l.y > 1.45 * s.gap;
    const smaller = s.steady && prev && Math.abs(prev.size - l.size) > 0.12 * s.size;
    if (big) {
      if (heading && prev && prev.y - l.y < 2.2 * l.size) out[out.length - 1] += ` ${l.text}`;
      else out.push(`# ${l.text}`);
    } else if (!prev || heading || short || indented || apart || smaller) out.push(l.text);
    else out[out.length - 1] += ` ${l.text}`;
    heading = big;
    prev = l;
  }
  return out;
}

const DONE = /[.!؟?:؛»)\]]\s*$/;

/** Join pages: a paragraph that runs over the page break becomes one again. */
export function joinPages(pages: string[]): string[] {
  const out: string[] = [];
  for (const page of pages) {
    const paras = page.split("\n").map((p) => p.trim()).filter(Boolean);
    const last = out[out.length - 1];
    if (last && paras.length && !last.startsWith("# ") && !paras[0].startsWith("# ") && !DONE.test(last)) out[out.length - 1] = `${last} ${paras.shift()}`;
    out.push(...paras);
  }
  return out;
}

export interface Part {
  title: string;
  paras: string[];
}

/** Chapters at headings. Long ones are split so that each is ready to read quickly. */
export function toParts(paras: string[], size = 1200): Part[] {
  const out: Part[] = [];
  let count = 0, piece = 1, title = "";
  const open = (t: string) => {
    out.push({ title: t, paras: [] });
    count = 0;
  };
  for (const p of paras) {
    if (p.startsWith("# ")) {
      title = p.slice(2).trim();
      piece = 1;
      const last = out[out.length - 1];
      if (last && !last.paras.length) last.title += ` · ${title}`; // two headings in a row
      else open(title);
      continue;
    }
    if (!out.length) open("");
    if (count > size) {
      piece++;
      open(title ? `${title} (${piece})` : "");
    }
    out[out.length - 1].paras.push(p);
    count += p.split(" ").length;
  }
  const kept = out.filter((p) => p.paras.length);
  kept.forEach((p, i) => (p.title ||= `الجزء ${i + 1}`));
  return kept;
}
