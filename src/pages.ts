import type { Book, Token } from "./book";

/** How a book is cut into pages. The browser's own columns do the cutting: every column is a page. */

export interface Geometry {
  /** pages side by side */
  sides: 1 | 2;
  /** the paper of one page */
  paper: number;
  tall: number;
  /** the text on it */
  width: number;
  height: number;
  /** the empty edge at each side */
  edge: number;
  /** the room above and below the text. On a phone the tools around the page name the chapter and the page. */
  head: number;
  foot: number;
  size: number;
}

/** Two pages side by side where they fit, like an open book. */
export function geometryOf(room: { width: number; height: number }, size: number): Geometry {
  if (room.height < 420 && room.width >= 560) {
    // a phone on its side: the open book takes the whole height
    const paper = Math.floor(Math.min((room.width - 24) / 2, 560));
    const [tall, edge] = [Math.floor(room.height), 28];
    return { sides: 2, paper, tall, width: paper - 2 * edge, height: tall - 84, edge, head: 44, foot: 40, size };
  }
  const sides = room.width >= 900 && room.width > room.height * 1.15 ? 2 : 1;
  const phone = room.width < 600;
  const tall = Math.floor(phone ? room.height : Math.min(room.height - 32, 980));
  const paper = Math.floor(phone ? room.width : Math.min((room.width - (sides === 2 ? 128 : 48)) / sides, tall * 0.8, 640));
  const edge = phone ? 22 : Math.round(Math.max(28, paper * 0.09));
  const [head, foot] = phone ? [8, 4] : [44, 40];
  return { sides, paper, tall, width: paper - 2 * edge, height: tall - head - foot, edge, head, foot, size };
}

export const keyOf = (g: Geometry) => [g.sides, g.width, g.height, g.edge, g.size].join("x");

export interface Section {
  /** chapters from..to, without `to`. The front of the book has none. */
  from: number;
  to: number;
}

const WORDS = 1200;
const LONG = 2500;

/**
 * A chapter with smaller headings starts on a new page, and a long one is laid out in pieces that start at such a heading.
 * In a book without them, short chapters follow each other on the same page, as in print.
 * The first section is the title page with the contents.
 */
export function sectionsOf(book: Book): Section[] {
  const out: Section[] = [{ from: 0, to: 0 }];
  const subs = book.chapters.some((c) => c.sub);
  let words = Infinity;
  book.chapters.forEach((c, i) => {
    const last = out[out.length - 1];
    if (book.own || (subs ? !c.sub || words > LONG : words > WORDS) || c.part !== book.chapters[i - 1]?.part) {
      out.push({ from: i, to: i + 1 });
      words = 0;
    } else last.to = i + 1;
    words += c.words ?? c.paras.reduce((n, p) => n + p.length, 0);
  });
  return out;
}

export const sectionOf = (sections: Section[], chapter: number) => Math.max(1, sections.findIndex((s) => chapter >= s.from && chapter < s.to));

export const headOf = (book: Book, chapter: number) => (book.chapters[chapter].sub ? "h3" : "h2");

/** The part that starts with this chapter, if one does. */
export const partAt = (book: Book, chapter: number) => {
  const { part } = book.chapters[chapter];
  return part && part !== book.chapters[chapter - 1]?.part ? part : undefined;
};

/** Quran verses get the brackets that printed books give them. */
export const printed = (s: string) => s.replaceAll("{", "﴿").replaceAll("}", "﴾");

/** A line of poetry: two short halves with a gap. */
export function isPoem(tokens: Token[]): boolean {
  const gaps = tokens.filter((t) => t[0].includes("...")).length;
  return tokens.length <= 14 && tokens.length >= 5 && gaps === 1 && tokens.slice(3, -2).some((t) => t[0].includes("..."));
}

/** The page that holds an element, counted from the start of its section. */
export function pageOf(el: Pick<Element, "getBoundingClientRect">, flow: Element, g: Geometry): number {
  const [a, b] = [el.getBoundingClientRect(), flow.getBoundingClientRect()];
  return Math.max(0, Math.floor((b.right - a.right + 2) / g.paper));
}

export interface Counted {
  key: string;
  /** pages in each section */
  pages: number[];
  /** the page of its section on which each chapter starts */
  starts: number[];
}

/** What the page counter needs of a chapter. */
export type Plain = { poem: boolean; text: string }[];

const make = (tag: string, name: string, text?: string) => {
  const e = document.createElement(tag);
  e.className = name;
  if (text !== undefined) e.textContent = text;
  return e;
};

/** Lay out one section out of sight, with the same markup as the reader but without a button for each word. */
function layOut(host: HTMLElement, book: Book, section: Section, texts: Plain[], g: Geometry): { flow: HTMLElement; heads: Element[]; end: Element } {
  const flow = make("div", "flow");
  Object.assign(flow.style, flowStyle(g));
  const heads: Element[] = [];
  if (section.to === 0) {
    flow.append(make("div", "title-page"), make("h2", "", "المحتويات"));
    const list = make("ol", "toc");
    book.chapters.forEach((c, i) => {
      if (c.sub) return;
      const part = partAt(book, i);
      if (part) list.append(make("li", "toc-part", part));
      const li = make("li", ""), b = make("button", "");
      b.append(make("span", "", c.title), make("i", ""), make("b", "", "٠٠٠"));
      li.append(b);
      list.append(li);
    });
    flow.append(list);
  }
  for (let c = section.from; c < section.to; c++) {
    const part = partAt(book, c);
    const box = make("section", "");
    if (part) box.append(make("div", "part-page", part));
    const h = make(headOf(book, c), "", book.chapters[c].title);
    heads.push(h);
    box.append(h, ...texts[c - section.from].map((p) => make("p", p.poem ? "poem" : "", printed(p.text))));
    flow.append(box);
  }
  const end = make("i", "end");
  flow.append(end);
  host.replaceChildren(flow);
  return { flow, heads, end };
}

export function countSection(host: HTMLElement, book: Book, section: Section, texts: Plain[], g: Geometry): { pages: number; starts: number[] } {
  const { flow, heads, end } = layOut(host, book, section, texts, g);
  const pages = pageOf(end, flow, g) + 1;
  const starts = heads.map((h) => pageOf(h, flow, g));
  host.replaceChildren();
  return { pages: Math.ceil(pages / g.sides) * g.sides, starts };
}

/** The pages of a section that hold these places, each given by how many letters of its paragraph come before it. */
export function findInSection(host: HTMLElement, book: Book, section: Section, texts: Plain[], g: Geometry, spots: { chapter: number; para: number; letter: number }[]): number[] {
  const { flow } = layOut(host, book, section, texts, g);
  const out = spots.map((s) => {
    const p = flow.querySelectorAll(":scope > section")[s.chapter - section.from]?.querySelectorAll("p")[s.para], text = p?.firstChild;
    if (!p || !text) return 0;
    const range = document.createRange(), at = Math.min(s.letter, (text.textContent ?? "").length - 1);
    range.setStart(text, Math.max(0, at));
    range.setEnd(text, at + 1);
    return pageOf(range, flow, g);
  });
  host.replaceChildren();
  return out;
}

export const flowStyle = (g: Geometry) => ({
  width: `${g.sides * g.paper - 2 * g.edge}px`,
  height: `${g.height}px`,
  top: `${g.head}px`,
  right: `${g.edge}px`,
  columnWidth: `${g.width}px`,
  columnGap: `${2 * g.edge}px`,
  fontSize: `${g.size}px`,
});

/** Asks for the Arabic font, which the browser would otherwise fetch only after the first layout. */
export const fontReady = () => Promise.all([400, 700].map((w) => document.fonts.load(`${w} 20px "Scheherazade New"`, "ق"))).catch(() => {});

const digits = new Intl.NumberFormat("ar-EG", { useGrouping: false });
export const arabic = (n: number) => digits.format(n);
