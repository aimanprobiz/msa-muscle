import { useCallback, useEffect, useRef, useState } from "react";
import type { Book, English, Token } from "./book";
import { toEnglish } from "./prep/english-desk";
import { hasTranslator } from "./prep/tools";
import { sentencesOf } from "./rough";
import { loadRough, saveRough, type Rough } from "./store";

/** Rough English for a book that came without any: the page you read first, then a little ahead of you. */

interface Text {
  chapter: number;
  paras: Token[][];
  raw?: string[];
  english?: English;
}
export type RoughState = { stage: "ask" | "work" } | { stage: "download"; share: number } | { stage: "failed"; why: "download" | "work" };

/** How many words from the open page on are translated before the app waits for you. */
const AHEAD = 700;

export function useRough(book: Book, texts: Text[] | undefined, at: [chapter: number, para: number, word: number] | undefined) {
  const kept = useRef(new Map<number, Rough>());
  const busy = useRef(new Set<string>());
  const [made, setMade] = useState(0); // grows when there is more English
  const [loaded, setLoaded] = useState<Text[]>();
  const [allowed, setAllowed] = useState(false);
  const [state, setState] = useState<RoughState>({ stage: "work" });
  const [tries, setTries] = useState(0);

  useEffect(() => {
    if (!book.own || !texts) return;
    let live = true;
    (async () => {
      for (const t of texts) {
        if (t.english || t.raw || kept.current.has(t.chapter)) continue;
        const old = await loadRough(book.id, t.chapter).catch(() => undefined);
        if (!kept.current.has(t.chapter)) kept.current.set(t.chapter, old ?? { paras: {} });
      }
      if (!live) return;
      setLoaded(texts);
      setMade((n) => n + 1);
    })();
    return () => { live = false; };
  }, [book, texts]);

  const on = !!at;
  useEffect(() => {
    if (!book.own || !on || allowed) return;
    let live = true;
    void hasTranslator().then((has) => live && (has ? setAllowed(true) : setState({ stage: "ask" })));
    return () => { live = false; };
  }, [book, on, allowed]);

  const [chapter, para] = at ?? [];
  useEffect(() => {
    if (!allowed || !loaded || loaded !== texts || chapter === undefined || para === undefined) return;
    let live = true;
    (async () => {
      let words = 0;
      for (const t of loaded) {
        if (t.english || t.raw || t.chapter < chapter) continue;
        const mine = kept.current.get(t.chapter)!;
        for (let p = t.chapter === chapter ? para : 0; p < t.paras.length && words < AHEAD; p++) {
          words += t.paras[p].length;
          const key = `${t.chapter}:${p}`;
          if (mine.paras[p] || busy.current.has(key)) continue;
          busy.current.add(key);
          try {
            const cut = sentencesOf(t.paras[p]);
            const title = mine.title === undefined ? [book.chapters[t.chapter].title] : [];
            setState((s) => (s.stage === "download" ? s : { stage: "work" }));
            const got = await toEnglish([...cut.map((s) => s[1]), ...title], (share) => setState({ stage: "download", share }));
            setState({ stage: "work" });
            if (title.length) mine.title = got.pop();
            mine.paras[p] = cut.map(([start], i) => [start, got[i]]);
            setMade((n) => n + 1);
            await saveRough(book.id, t.chapter, mine).catch(() => {}); // without room on the device it is made again next time
          } finally {
            busy.current.delete(key);
          }
          if (!live) return;
        }
      }
    })().catch((why) => live && setState({ stage: "failed", why: why === "download" ? "download" : "work" }));
    return () => { live = false; };
  }, [book, texts, loaded, allowed, chapter, para, tries]);

  const start = useCallback(() => {
    setState({ stage: "download", share: 0 });
    setAllowed(true);
    setTries((n) => n + 1);
  }, []);
  const of = (t: Text) => (t.english ? undefined : kept.current.get(t.chapter));
  return { of, made, state, start };
}
