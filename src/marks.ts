import { useCallback, useEffect, useRef, useState } from "react";
import type { Book } from "./book";
import { findInSection, sectionOf, type Counted, type Geometry, type Plain, type Section } from "./pages";
import { loadMarks, saveMarks, type Mark } from "./store";

/** The pages you marked in a book, in the order of its text. */

export const inOrder = (marks: Mark[]) => [...marks].sort((a, b) => a.chapter - b.chapter || a.para - b.para || a.word - b.word);
export const markId = (m: Mark) => `${m.chapter},${m.para},${m.word}`;

export function useMarks(book: string) {
  const [marks, setMarks] = useState<Mark[]>([]);
  const [failed, setFailed] = useState(false);
  const now = useRef(marks);
  const show = (m: Mark[]) => setMarks((now.current = m));
  useEffect(() => {
    let live = true;
    loadMarks(book).then((m) => live && show(m)).catch(() => {});
    return () => { live = false; };
  }, [book]);
  const change = useCallback((next: (m: Mark[]) => Mark[]) => {
    const old = now.current;
    show(inOrder(next(old)));
    setFailed(false);
    saveMarks(book, now.current).catch(() => {
      show(old);
      setFailed(true);
    });
  }, [book]);
  return { marks, change, failed };
}

/** Finds the page of each mark, counted from the title page. The pages move when the text size changes, the marks don't. */
export function useMarkPages(book: Book, sections: Section[], marks: Mark[], counted: Counted | undefined, g: Geometry | undefined, host: React.RefObject<HTMLDivElement | null>, load: (s: Section) => Promise<{ plain: Plain[]; letter: (m: Mark) => number }>): Record<string, number> {
  const [pages, setPages] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!counted || !g || !marks.length) return setPages({});
    let live = true;
    (async () => {
      const out: Record<string, number> = {};
      for (const at of new Set(marks.map((m) => sectionOf(sections, m.chapter)))) {
        const here = marks.filter((m) => sectionOf(sections, m.chapter) === at);
        const { plain, letter } = await load(sections[at]);
        if (!live || !host.current) return;
        const before = counted.pages.slice(0, at).reduce((n, p) => n + p, 0);
        const found = findInSection(host.current, book, sections[at], plain, g, here.map((m) => ({ chapter: m.chapter, para: m.para, letter: letter(m) })));
        here.forEach((m, i) => (out[markId(m)] = before + found[i]));
      }
      if (live) setPages(out);
    })().catch(() => {});
    return () => { live = false; };
  }, [book, sections, marks, counted, g, host, load]);
  return pages;
}
