import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { mainOf, type Book, type English, type Entry, type Token } from "./book";
import { Star } from "./Cover";
import { EditEnglish, CopyArabic, type Editing } from "./EditEnglish";
import { withEdits, type Edits } from "./edits";
import { arabicOf, englishOf, partsOf, type PageEnglish } from "./english";
import { applyFixes, type Fixes } from "./fixes";
import { markId, useMarkPages, useMarks } from "./marks";
import { arabic, countSection, flowStyle, fontReady, geometryOf, headOf, isPoem, keyOf, pageOf, partAt, printed, sectionOf, sectionsOf, type Counted, type Geometry, type Plain, type Section } from "./pages";
import { prepareBook, statusOf, watch, type Status } from "./prep/desk";
import { useRough, type RoughState } from "./useRough";
import { savedIn, useWords } from "./saved";
import { TextSize, THEMES } from "./Settings";
import { loadCount, loadEdits, loadFixes, loadPart, loadPlace, saveCount, saveFixes, savePlace, type Mark, type Settings } from "./store";
import { TashkilTool } from "./Tools";
import { Choice, Icon } from "./ui";
import { WordCard } from "./WordCard";

type Panel = "contents" | "marks" | "pages" | "text";

interface Props {
  book: Book;
  settings: Settings;
  change: (patch: Partial<Settings>) => void;
  close: () => void;
}

/** One chapter with its text, or only the raw text while its tashkil is being added. */
interface Text {
  chapter: number;
  paras: Token[][];
  entries: Entry[];
  raw?: string[];
  english?: English;
}

type Spot = [chapter: number, para: number, word: number];
/** Where to go once the pages are laid out: a page of the section, its last page, or a place in the text. */
type Goal = { page: number } | { last: true } | { chapter: number; para: number; word?: number; exact?: boolean };

const Paragraph = memo(function Paragraph({ tokens, index, tashkil, picked, saved }: { tokens: Token[]; index: number; tashkil: boolean; picked: number; saved: string }) {
  const kept = new Set(saved.split(",")); // a string, so that only the paragraphs that change are drawn again
  return (
    <p data-para={index} className={isPoem(tokens) ? "poem" : undefined}>
      {tokens.map((t, i) => (
        <span key={i}>
          {printed(t[0])}
          <span
            role="button"
            tabIndex={i === (picked < 0 ? 0 : picked) ? 0 : -1}
            aria-pressed={i === picked}
            aria-description={kept.has(String(i)) ? "Saved" : undefined}
            data-word={i}
            className={`w${kept.has(String(i)) ? " kept" : ""}${t[4]?.u ? " unsure" : ""}${tashkil ? "" : " plain"}`}
            data-plain={tashkil ? undefined : t[1].replace(/[\u064b-\u0652\u0670]/g, "")}
          >
            {t[2]}
          </span>
          {t[4]?.z && printed(t[4].z)}
        </span>
      ))}
    </p>
  );
});

async function loadText(book: Book, chapter: number): Promise<Text> {
  const fixes = await loadFixes(book.id);
  if (!book.own && !book.split) return { chapter, ...applyFixes({ paras: book.chapters[chapter].paras, entries: book.entries }, chapter, fixes), english: book.chapters[chapter].english };
  const p = await loadPart(book.id, chapter);
  return p?.paras ? { chapter, ...applyFixes({ paras: p.paras, entries: p.entries ?? [] }, chapter, fixes), english: p.english } : { chapter, paras: [], entries: [], raw: p?.raw ?? [] };
}
const loadTexts = (book: Book, s: Section) => Promise.all(Array.from({ length: s.to - s.from }, (_, i) => loadText(book, s.from + i)));

const plainOf = (t: Text): Plain =>
  t.raw ? t.raw.map((text) => ({ poem: false, text })) : t.paras.map((p) => ({ poem: isPoem(p), text: p.map((w) => w[0] + w[2]).join("") + (p[p.length - 1]?.[4]?.z ?? "") }));

/** The text of a section for finding marks in it, and how many letters come before a marked word. */
async function plainTexts(book: Book, s: Section): Promise<{ plain: Plain[]; letter: (m: Mark) => number }> {
  const texts = await loadTexts(book, s);
  return {
    plain: texts.map(plainOf),
    letter: (m) => {
      const words = texts[m.chapter - s.from]?.paras[m.para];
      return words?.[m.word] ? words.slice(0, m.word).reduce((n, w) => n + w[0].length + w[2].length, words[m.word][0].length) : 0;
    },
  };
}

function useMatch(query: string): boolean {
  const [on, setOn] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const m = matchMedia(query), look = () => setOn(m.matches);
    look();
    m.addEventListener("change", look);
    return () => m.removeEventListener("change", look);
  }, [query]);
  return on;
}

/** The text of the open section. Its neighbours are fetched early, so that turning to them doesn't wait. */
function useTexts(book: Book, sections: Section[], at: number | undefined) {
  const kept = useRef(new Map<number, Text[]>());
  const [, redraw] = useState(0);
  const [status, setStatus] = useState<Status>({ stage: "wait", share: 0 });

  useEffect(() => {
    if (at === undefined) return;
    let live = true;
    const fetch = async (i: number) => {
      if (!sections[i] || kept.current.has(i)) return;
      const t = await loadTexts(book, sections[i]);
      if (!live) return;
      if (t.every((x) => !x.raw)) kept.current.set(i, t);
      if (i === at) {
        kept.current.set(i, t);
        redraw((n) => n + 1);
      }
    };
    for (const i of kept.current.keys()) if (Math.abs(i - at) > 2) kept.current.delete(i);
    void fetch(at).then(() => {
      if (live) void fetch(at + 1).then(() => fetch(at - 1));
    });
    if (!book.own || at === 0) return () => { live = false; };

    const chapter = sections[at].from;
    if (statusOf(book.id, chapter).stage !== "ready") prepareBook(book, chapter);
    setStatus(statusOf(book.id, chapter));
    const stop = watch((p, s) => {
      if (p.book !== book.id || p.part !== chapter) return;
      setStatus(s);
      if (s.stage === "ready" && kept.current.get(at)?.some((t) => t.raw)) {
        kept.current.delete(at);
        void fetch(at);
      }
    });
    return () => {
      live = false;
      stop();
    };
  }, [book, sections, at]);
  /** Reads the open section again, after a correction. The old text stays until the new one is there. */
  const again = useCallback(async () => {
    if (!at) return;
    const t = await loadTexts(book, sections[at]);
    kept.current.clear();
    kept.current.set(at, t);
    redraw((n) => n + 1);
  }, [book, sections, at]);
  return { again, texts: at === undefined ? undefined : at === 0 ? NONE : kept.current.get(at), status };
}
const NONE: Text[] = [];

/** Counts the pages of the whole book in small steps, so that the app stays quick meanwhile. */
function useCounted(book: Book, sections: Section[], g: Geometry | undefined, host: React.RefObject<HTMLDivElement | null>): Counted | undefined {
  const [done, setDone] = useState<Counted>();
  const key = g && `${keyOf(g)}/${sections.length}/5`;
  useEffect(() => {
    if (!g || !key) return;
    let live = true;
    (async () => {
      const old = await loadCount(book.id).catch(() => undefined);
      if (old?.key === key) return live && setDone(old);
      await fontReady();
      const all: Counted = { key, pages: [], starts: [] };
      for (const s of sections) {
        const texts = await loadTexts(book, s);
        await new Promise((ok) => setTimeout(ok));
        if (!live || !host.current) return;
        const { pages, starts } = countSection(host.current, book, s, texts.map(plainOf), g);
        all.pages.push(pages);
        all.starts.push(...starts);
      }
      if (!live) return;
      setDone(all);
      saveCount(book.id, all).catch(() => {});
    })().catch(() => {});
    return () => { live = false; };
  }, [book, sections, key]);
  return done?.key === key ? done : undefined;
}

function Waiting({ status, retry }: { status: Status; retry: () => void }) {
  const share = "share" in status ? ` ${Math.round(status.share * 100)}%` : "";
  return (
    <div className="waiting" lang="en" dir="ltr" role="status">
      {status.stage === "failed" ? (
        <>
          {status.why === "download"
            ? "The tashkil tools couldn't be downloaded. Connect to the internet and try again. The app needs this download only once."
            : "The tashkil couldn't be added to this chapter on this device."}
          <button className="line" onClick={retry}>Try again</button>
        </>
      ) : status.stage === "download" ? (
        `Downloading the tashkil tools, only this once…${share}`
      ) : (
        `Adding the tashkil and word details…${share} You can read the plain text meanwhile.`
      )}
    </div>
  );
}

/** Rough English can be badly wrong, so this says it loudly and helps to get a better translation: `arabic` is the page's text, to copy.
 * People who find it too much can shrink it to a small sign. That holds for every page, and tapping the sign opens the warning on this page only. */
function RoughWarning({ title, arabic, small, shrink }: { title: string; arabic: string; small: boolean; shrink: () => void }) {
  const [open, setOpen] = useState(false);
  const sign = useRef<HTMLButtonElement>(null), box = useRef<HTMLDivElement>(null);
  const tapped = useRef(false);
  const shown = open || !small;
  // the button that was tapped is gone, so the keyboard goes on from what took its place
  useEffect(() => {
    if (tapped.current) (shown ? box : sign).current?.focus({ preventScroll: true });
    tapped.current = false;
  }, [shown]);
  const show = (to: boolean) => {
    tapped.current = true;
    setOpen(to);
    if (!to && !small) shrink();
  };
  const link = (to: string, name: string) => <a href={to} target="_blank" rel="noreferrer">{name}</a>;
  if (!shown) return <button ref={sign} className="sign" aria-label="Rough translation. Show the warning" onClick={() => show(true)}><Icon name="warning" />Rough translation</button>;
  return (
    <div ref={box} className="rough" role="note" tabIndex={-1}>
      <h4><Icon name="warning" />{title}</h4>
      <p>It is made by a small, simple translator, and it can even say the opposite of the Arabic.</p>
      <p><b>For a better translation,</b> copy the Arabic and give it to an AI like {link("https://claude.ai/", "Claude")} or {link("https://chatgpt.com/", "ChatGPT")}, or to {link("https://translate.google.com/?sl=ar&tl=en", "Google Translate")}. Then tap Edit and paste the answer in. For Quran and hadith, use a published translation.</p>
      <div>
        {arabic && <CopyArabic arabic={arabic} />}
        <button className="hide" aria-label="Hide this warning" onClick={() => show(false)}>Hide</button>
      </div>
    </div>
  );
}

/** Above rough English: how far it is, and that it is only rough. */
function Rough({ state, missing, waiting, start, ...warn }: { state: RoughState; missing: boolean; waiting: boolean; arabic: string; small: boolean; shrink: () => void; start: () => void }) {
  if (waiting) return <p className="note" role="status">The English can be made once this chapter has its tashkil.</p>;
  const warning = <RoughWarning key={warn.arabic} title="Warning: this translation can be wrong" {...warn} />;
  if (!missing) return warning;
  if (state.stage === "ask") {
    return (
      <div className="offer">
        <h3>Rough English</h3>
        <p>This book came without English. The app can translate it on this device, for free. It downloads about 28 MB first, only this once.</p>
        <button className="main" onClick={start}>Translate this book</button>
        <RoughWarning key={warn.arabic} title="Warning: the result can be wrong" {...warn} />
      </div>
    );
  }
  return (
    <>
      {warning}
      {state.stage === "failed" ? (
        <div className="offer" role="alert">
          <p>{state.why === "download" ? "The translator couldn't be downloaded. Connect to the internet and try again. The app needs this download only once." : "This page couldn't be translated on this device."}</p>
          <button className="line" onClick={start}>Try again</button>
        </div>
      ) : (
        <p className="note" role="status">{state.stage === "download" ? `Downloading the translator, only this once… ${Math.round(state.share * 100)}%` : "Translating this page…"}</p>
      )}
    </>
  );
}

export function Reader({ book, settings, change, close }: Props) {
  const sections = useMemo(() => sectionsOf(book), [book]);
  const [section, setSection] = useState<number>();
  const [page, setPage] = useState(0);
  const [own, setOwn] = useState<{ pages: number; heads: number[] }>(); // of the open section, as it is laid out now
  const [picked, setPicked] = useState<Spot>();
  const [panel, setPanel] = useState<Panel>();
  const [bars, setBars] = useState(true); // with one page open, a tap on it hides the tools, and so does turning it by hand
  const [tip, setTip] = useState(false); // the first time, say how to get them back
  const docked = useMatch("(min-width: 1180px) and (min-height: 481px)"); // room for a panel beside the book
  const [g, setG] = useState<Geometry>();
  const [globe, setGlobe] = useState<number>(); // English is on, for the page beside this many others. It stays on when the page turns.
  const [english, setEnglish] = useState<PageEnglish & { rough: boolean; arabic: string; editing?: Editing }>(); // of the open page
  const [reading, setReading] = useState<Spot>(); // the first word of the page that is shown in English
  const [slide, setSlide] = useState<number>();
  const desk = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const sheets = useRef<HTMLDivElement>(null);
  const flow = useRef<HTMLDivElement>(null);
  const hidden = useRef<HTMLDivElement>(null);
  const goal = useRef<Goal>({ page: 0 });
  const place = useRef<Goal>({ page: 0 }); // what the page shows, to find it again after a change of size
  const aimed = useRef<number>(undefined); // the page that the layout asked for, until it is shown
  const turned = useRef(false);
  const { texts, status, again } = useTexts(book, sections, section);
  const words = useWords();
  const saved = useMemo(() => texts?.map((t) => savedIn(t.paras, t.entries, words)), [texts, words]);
  const counted = useCounted(book, sections, g, hidden);
  const sides = g?.sides ?? 1;
  const { marks, change: changeMarks, failed } = useMarks(book.id);
  const loadPlain = useCallback((s: Section) => plainTexts(book, s), [book, status.stage]);
  const markPages = useMarkPages(book, sections, marks, counted, g, hidden, loadPlain);
  const [ribbon, setRibbon] = useState<{ can: boolean; here: string[] }>({ can: false, here: [] }); // the marks on the open pages

  // ---------- where to start ----------

  useEffect(() => {
    let live = true;
    loadPlace(book.id).catch(() => undefined).then((p) => {
      if (!live) return;
      if (p && p.chapter >= 0 && book.chapters[p.chapter]) {
        goal.current = { chapter: p.chapter, para: p.para, word: p.word };
        setSection(sectionOf(sections, p.chapter));
      } else setSection(0);
    });
    return () => { live = false; };
  }, [book, sections]);

  useLayoutEffect(() => {
    const el = desk.current!;
    const look = () => {
      const next = geometryOf({ width: el.clientWidth, height: el.clientHeight }, settings.size);
      setG((old) => {
        if (old && keyOf(old) === keyOf(next)) return old;
        if (old) goal.current = place.current;
        return next;
      });
    };
    look();
    const watcher = new ResizeObserver(look);
    watcher.observe(el);
    return () => watcher.disconnect();
  }, [settings.size]);

  // ---------- laying out ----------

  const spotOf = (el: Element | null | undefined): Spot | undefined => {
    const w = el?.closest<HTMLElement>("[data-word]"), p = w?.closest<HTMLElement>("[data-para]"), c = p?.closest<HTMLElement>("[data-chapter]");
    return w && p && c ? [Number(c.dataset.chapter), Number(p.dataset.para), Number(w.dataset.word)] : undefined;
  };
  const find = (s: { chapter: number; para: number; word?: number; exact?: boolean }) => {
    const c = flow.current?.querySelector(`[data-chapter="${s.chapter}"]`);
    if (s.para === 0 && !s.word && !s.exact) return c;
    const p = c?.querySelector(`[data-para="${s.para}"]`);
    return p?.querySelector(`[data-word="${s.word ?? 0}"]`) ?? p ?? c;
  };

  const firstOn = (page: number) => {
    const words = [...flow.current!.querySelectorAll<HTMLElement>(texts![0]?.raw ? "[data-para]" : "[data-word]")];
    let low = 0, high = words.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (pageOf(words[mid], flow.current!, g!) < page) low = mid + 1;
      else high = mid;
    }
    const el = words[Math.min(low, words.length - 1)];
    const spot = spotOf(el);
    return spot ? { chapter: spot[0], para: spot[1], word: spot[2] } : { chapter: sections[section!].from, para: Number(el?.dataset.para ?? 0) };
  };

  /** Count the pages of this section and open the one that was asked for. */
  const arrange = useCallback(() => {
    if (!g || !flow.current) return;
    const end = flow.current.querySelector(".end")!;
    const pages = Math.ceil((pageOf(end, flow.current, g) + 1) / g.sides) * g.sides;
    const heads = [...flow.current.querySelectorAll("section > :is(h2, h3)")].map((h) => pageOf(h, flow.current!, g));
    setOwn((o) => (o && o.pages === pages && o.heads.join() === heads.join() ? o : { pages, heads }));
    const to = goal.current;
    const found = "chapter" in to ? find(to) : undefined;
    const n = "last" in to ? pages - 1 : "page" in to ? to.page : found ? pageOf(found, flow.current, g) : 0;
    const open = Math.min(pages - 1, Math.max(0, n));
    aimed.current = open - (open % g.sides);
    setPage(aimed.current);
    if (found) place.current = to;
  }, [g]);

  useLayoutEffect(() => {
    if (!texts || !g) return;
    arrange();
    let live = true;
    void fontReady().then(() => live && arrange());
    return () => { live = false; };
  }, [texts, g, arrange]);

  // Another page simply appears, softly and without any movement.
  useLayoutEffect(() => {
    if (!turned.current || !texts || !own || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    turned.current = false;
    for (const e of [...(sheets.current?.children ?? []), ...(stage.current?.querySelectorAll(".english") ?? [])]) e.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 160, easing: "ease-out" });
  });

  // Remember the first word on the page.
  useEffect(() => {
    if (!g || !texts || !flow.current || section === undefined) return;
    if (aimed.current !== undefined && aimed.current !== page) return;
    if (section === 0) {
      place.current = { page };
      goal.current = { page };
      const timer = setTimeout(() => savePlace(book.id, { chapter: -1, para: 0 }).catch(() => {}), 300);
      return () => clearTimeout(timer);
    }
    // Only turning the page changes the place. A change of size or font keeps it, so that going back finds the same page.
    const at = "chapter" in place.current ? place.current : firstOn(page);
    place.current = goal.current = at;
    const timer = setTimeout(() => savePlace(book.id, { ...at, page: number, of: total }).catch(() => {}), 300);
    return () => clearTimeout(timer);
  });

  // ---------- bookmarks ----------

  useLayoutEffect(() => {
    const open = (n: number) => n >= page && n < page + sides;
    let next = { can: false, here: [] as string[] };
    if (section && texts?.every((t) => !t.raw) && own && g && flow.current) {
      const first = firstOn(page), el = find({ ...first, exact: true });
      next = {
        can: !!el && open(pageOf(el, flow.current, g)),
        here: marks.filter((m) => m.chapter >= sections[section].from && m.chapter < sections[section].to).filter((m) => { const w = find({ ...m, exact: true }); return !!w && open(pageOf(w, flow.current!, g)); }).map(markId),
      };
    }
    setRibbon((old) => (old.can === next.can && old.here.join() === next.here.join() ? old : next));
  }, [marks, section, page, sides, texts, own, g]);

  function toggleMark() {
    if (ribbon.here.length) return changeMarks((all) => all.filter((m) => !ribbon.here.includes(markId(m))));
    if (!ribbon.can) return;
    const { chapter, para, word = 0 } = firstOn(page);
    const words = texts!.find((t) => t.chapter === chapter)!.paras[para];
    const text = words.slice(word, word + 9).map((w, i) => (i ? w[0] : "") + w[2]).join("");
    changeMarks((all) => [...all, { chapter, para, word, text, at: Date.now() }]);
  }

  // ---------- page numbers ----------

  const pagesOf = (i: number) => (i === section && own ? own.pages : (counted?.pages[i] ?? 0));
  const before = (i: number) => sections.slice(0, i).reduce((n, _, j) => n + pagesOf(j), 0);
  const front = pagesOf(0);
  const all = counted ? before(sections.length) : undefined;
  const total = all === undefined ? undefined : all - front;
  const number = counted && section ? before(section) - front + page + 1 : undefined;
  const startOf = (c: number) => {
    if (!counted) return undefined;
    const s = sectionOf(sections, c);
    return before(s) - front + (s === section && own ? (own.heads[c - sections[s].from] ?? 0) : counted.starts[c]) + 1;
  };
  /** The chapter that a page belongs to: the last one that starts on it or before it. */
  const chapterAt = (s: number, p: number) => {
    let c = sections[s].from;
    for (let i = c; i < sections[s].to; i++) if ((s === section && own ? own.heads[i - sections[s].from] : (counted?.starts[i] ?? 0)) <= p) c = i;
    return c;
  };
  const chapter = section ? chapterAt(section, page) : undefined;

  // ---------- moving ----------

  function leave() {
    turned.current = true;
    setPicked(undefined);
    setPanel(undefined);
  }

  function move(to: number, next: Goal) {
    if (section === undefined) return;
    goal.current = place.current = next;
    if (to === section) arrange();
    else {
      setOwn(undefined);
      setSection(to);
    }
  }

  /** Says whether there was a page to turn to. */
  function turn(ahead: boolean): boolean {
    if (section === undefined || !own) return false;
    const p = page + (ahead ? sides : -sides);
    if (p >= 0 && p < own.pages) {
      leave();
      aimed.current = p;
      place.current = { page: p };
      setPage(p);
    } else if (sections[section + (ahead ? 1 : -1)]) {
      leave();
      move(section + (ahead ? 1 : -1), ahead ? { page: 0 } : { last: true });
    } else return false;
    return true;
  }

  /** A swipe or a tap at the edge: you are reading, so the tools go away. The arrows are tools themselves, and leave them. */
  function turnByHand(ahead: boolean) {
    if (!turn(ahead) || sides === 2) return;
    setBars(false);
    if (settings.toldTools) return;
    setTip(true);
    change({ toldTools: true });
  }
  useEffect(() => {
    if (!tip) return;
    const timer = setTimeout(() => setTip(false), 7000);
    return () => clearTimeout(timer);
  }, [tip]);

  function toChapter(c: number) {
    if (section === undefined) return;
    leave();
    move(sectionOf(sections, c), { chapter: c, para: 0 });
  }

  function toMark(m: Mark) {
    if (section === undefined) return;
    leave();
    move(sectionOf(sections, m.chapter), { chapter: m.chapter, para: m.para, word: m.word, exact: true });
  }

  /** A page of the whole book, counted from the title page. */
  function toPage(n: number) {
    if (section === undefined || n === before(section) + page) return;
    let s = 0;
    while (s < sections.length - 1 && n >= pagesOf(s)) n -= pagesOf(s++);
    leave();
    move(s, { page: n });
  }

  function show(which: Panel) {
    setPicked(undefined);
    setPanel(panel === which ? undefined : which);
  }

  function pick(s: Spot | undefined) {
    if (s) setGlobe(undefined);
    setPanel(undefined);
    if (s && !settings.tappedWord) change({ tappedWord: true });
    setPicked((old) => (s && old && old.join() === s.join() ? undefined : s));
  }

  function step(from: Spot, way: 1 | -1) {
    if (!flow.current || !g || !texts) return;
    let [c, p, w] = from;
    const words = (cc: number, pp: number) => texts.find((t) => t.chapter === cc)?.paras[pp]?.length ?? 0;
    w += way;
    if (w < 0) {
      if (--p < 0) p = (texts.find((t) => t.chapter === --c)?.paras.length ?? 0) - 1;
      w = words(c, p) - 1;
    } else if (w >= words(c, p)) {
      w = 0;
      if (!words(c, ++p)) [c, p] = [c + 1, 0];
    }
    if (!words(c, p)) return;
    const el = flow.current.querySelector<HTMLElement>(`[data-chapter="${c}"] [data-para="${p}"] [data-word="${w}"]`);
    if (!el) return;
    const n = pageOf(el, flow.current, g);
    aimed.current = n - (n % sides);
    if (aimed.current !== page) place.current = { page: aimed.current };
    setPage(aimed.current);
    el.focus({ preventScroll: true });
    if (picked) setPicked([c, p, w]);
  }

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Tab") setBars(true);
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement;
      if (editing) return; // the keys are for the text
      if (e.key === "Escape") {
        setPicked(undefined);
        setPanel(undefined);
        if (!picked && !panel) setGlobe(undefined);
        return;
      }
      if (el.closest?.("input, select, .menu, .card")) return;
      const on = spotOf(el);
      if (on && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        return pick(on);
      }
      const way = e.key === "ArrowLeft" ? 1 : e.key === "ArrowRight" ? -1 : 0;
      if (way && (picked || on)) {
        e.preventDefault();
        return step(picked ?? on!, way);
      }
      const ahead = way === 1 || e.key === "PageDown" || (e.key === " " && !el.closest?.("button"));
      if (ahead || way === -1 || e.key === "PageUp") {
        e.preventDefault();
        turn(ahead);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  // a swipe to the right turns the left leaf over, as with a printed Arabic book
  const touch = useRef<{ x: number; y: number; id: number }>(undefined);
  const swiped = useRef(false);
  const down = (e: React.PointerEvent) => {
    swiped.current = false;
    touch.current = e.pointerType === "mouse" ? undefined : { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const up = (e: React.PointerEvent) => {
    const t = touch.current;
    touch.current = undefined;
    if (!t || t.id !== e.pointerId) return;
    const [dx, dy] = [e.clientX - t.x, e.clientY - t.y];
    if (Math.abs(dx) < 40 || Math.abs(dx) < 1.5 * Math.abs(dy)) return;
    swiped.current = true;
    turnByHand(dx > 0);
  };

  const click = (e: React.MouseEvent) => {
    if (swiped.current) return void (swiped.current = false);
    if ((e.target as HTMLElement).closest("button")) return;
    const spot = spotOf(e.target as HTMLElement);
    if (spot) return pick(spot);
    if (picked || panel) return pick(undefined);
    if (getSelection()?.toString()) return;
    const box = stage.current!.getBoundingClientRect();
    const share = (e.clientX - box.left) / box.width;
    if (share < 0.2) turnByHand(true);
    else if (share > 0.8) turnByHand(false);
    else if (sides === 1) setBars(!bars);
  };

  // ---------- the page in English ----------

  const translated = book.chapters.reduce((n, c, i) => (c.titleEn ? i : n), -1);
  const side = Math.min(globe ?? 0, sides - 1);
  function toggleGlobe(to: number) {
    setPicked(undefined);
    setPanel(undefined);
    setGlobe(to);
  }
  const [edits, setEdits] = useState<Edits>({});
  const [editing, setEditing] = useState<Editing>();
  useEffect(() => {
    let live = true;
    if (book.own) loadEdits(book.id).then((e) => live && setEdits(e), () => {});
    return () => { live = false; };
  }, [book]);
  const rough = useRough(book, texts, globe === undefined ? undefined : reading);
  useLayoutEffect(() => {
    if (globe === undefined || !texts || !own || !section || !g || !flow.current) return setEnglish(undefined);
    const words = [...flow.current.querySelectorAll<HTMLElement>("[data-word]")].filter((w) => pageOf(w, flow.current!, g) === page + side);
    const [first, last] = [spotOf(words[0]), spotOf(words[words.length - 1])];
    const heading = (c: number) => own.heads[c - sections[section].from] === page + side;
    const chapters = texts.map((t) => ({ chapter: t.chapter, arabic: book.chapters[t.chapter].title, title: edits[t.chapter]?.text ?? book.chapters[t.chapter].titleEn ?? rough.of(t)?.title, heading: heading(t.chapter), paras: t.paras, entries: t.entries, own: !!book.own && !t.english && !t.raw, english: t.english ?? withEdits(t, rough.of(t)?.paras, edits) }));
    const [from, to]: [Spot, Spot] = [first ?? [Infinity, 0, 0], last ?? [-1, 0, 0]];
    const here = texts.filter((t) => (first && last ? t.chapter >= first[0] && t.chapter <= last[0] : heading(t.chapter)));
    const seen = englishOf(chapters, from, to), parts = partsOf(chapters, from, to);
    const mine = parts.filter(({ c }) => c.own).map((p) => {
      const piece = seen.pieces.find((x) => JSON.stringify(x.part) === JSON.stringify(p.part));
      return { part: p.part, arabic: arabicOf(p), shown: (piece?.title ?? piece?.text)?.replace(/^… | …$/g, "") };
    });
    const yours = seen.yours || mine.some(({ part }) => "heading" in part && !!edits[part.heading]);
    setEnglish({ ...seen, rough: !!book.own && here.some((t) => !t.english), arabic: parts.map(arabicOf).join("\n\n"), editing: mine.length ? { parts: mine, yours } : undefined });
    const at = first ?? [here[0]?.chapter ?? texts[0]?.chapter ?? 0, 0, 0] as Spot;
    setReading((old) => (old?.join() === at.join() ? old : at));
  }, [globe, side, texts, own, section, page, g, rough.made, edits]);

  // ---------- the word card ----------

  const text = picked && texts?.find((t) => t.chapter === picked[0]);
  const tokens = picked && text?.paras[picked[1]];
  const token = picked && tokens?.[picked[2]];
  const [spot, setSpot] = useState<React.CSSProperties & { side: string }>();
  // The card goes where the word isn't: on the other page, or on the other half of a single page.
  useLayoutEffect(() => {
    if (!picked || !g || !flow.current) return setSpot(undefined);
    const w = find({ chapter: picked[0], para: picked[1], word: picked[2] })?.getBoundingClientRect();
    if (!w) return setSpot(undefined);
    if (docked) return setSpot({ side: "docked" });
    if (sides === 2) {
      const box = stage.current!.getBoundingClientRect();
      const left = w.left > box.left + box.width / 2;
      const width = Math.min(400, g.paper - 40);
      return setSpot({ side: "over", width, left: box.left + (left ? 0 : g.paper) + (g.paper - width) / 2, top: box.top + 32, maxHeight: g.tall - 64 });
    }
    const middle = w.top + w.height / 2;
    setSpot(middle < innerHeight * 0.52 ? { side: "low", maxHeight: innerHeight - w.bottom - 18 } : { side: "high", maxHeight: w.top - 18 });
  }, [picked, g, sides, page, docked]);

  async function correct(next: Fixes) {
    await saveFixes(book.id, next);
    await again();
  }

  // ---------- drawing ----------

  const value = section === undefined ? 0 : before(section) + page;
  const shown = slide ?? value;
  const label = (() => {
    if (all === undefined) return section === 0 ? "Title and contents" : "Counting the pages…";
    if (shown < front) return "Title and contents";
    let s = 0, n = shown;
    while (s < sections.length - 1 && n >= pagesOf(s)) n -= pagesOf(s++);
    const last = Math.min(total!, shown - front + sides);
    return (
      <>
        <bdi lang="ar" className="ar">{book.chapters[chapterAt(s, n)].title}</bdi>
        <span>{sides === 2 ? `Pages ${shown - front + 1} and ${last}` : `Page ${shown - front + 1}`} of {total}</span>
      </>
    );
  })();
  const drop = () => {
    if (slide !== undefined) {
      toPage(slide);
      setPanel("pages");
    }
    setSlide(undefined);
  };
  const mains = book.chapters.flatMap((c, i) => (c.sub ? [] : [i]));
  const main = chapter === undefined ? undefined : mainOf(book, chapter);
  const next = mains.find((i) => i > (main ?? -1));
  const previous = main === undefined ? undefined : mains.filter((i) => i < main).pop();
  const atEnd = section === sections.length - 1 && !!own && page + sides >= own.pages;

  const drag = (n: number) => setSlide(n - (n % sides));
  const pageName = (n: number) => (n < front ? "Title and contents" : `Page ${n - front + 1}`);
  const marked = ribbon.here.length > 0;
  // the open page with its neighbours
  const around = all === undefined ? [] : Array.from({ length: Math.min(5, all) }, (_, i) => Math.max(0, Math.min(shown - 2, all - 5)) + i);
  const ribbons = new Set(Object.values(markPages));
  const heads = new Set(book.chapters.map((_, i) => startOf(i)).map((n) => (n === undefined ? -1 : n - 1 + front)));

  const menu = (panel === "contents" || panel === "marks") ? (
    <nav className="menu contents" aria-label="Contents">
      <div className="head">
        <div className="pair" role="group" aria-label="Show">
          <button aria-pressed={panel === "contents"} onClick={() => setPanel("contents")}>Chapters</button>
          <button aria-pressed={panel === "marks"} onClick={() => setPanel("marks")}>Bookmarks</button>
        </div>
        <button className="icon-only" aria-label="Close" onClick={() => setPanel(undefined)}><Icon name="close" /></button>
      </div>
      {panel === "contents" ? (
        <>
          <Toc book={book} current={chapter} startOf={startOf} open={toChapter} smaller />
          <div className="ends">
            <button className="line" disabled={next === undefined} onClick={() => toChapter(next!)}><Icon name="back" />Next chapter</button>
            <button className="line" disabled={previous === undefined} onClick={() => toChapter(previous!)}>Previous chapter<Icon name="back" /></button>
          </div>
        </>
      ) : marks.length ? (
        <ul className="marks">
          {marks.map((m) => {
            const n = markPages[markId(m)];
            return (
              <li key={markId(m)}>
                <button className="open" onClick={() => toMark(m)}>
                  <span><small>{n === undefined ? "" : pageName(n)}</small><bdi lang="ar" className="ar">{book.chapters[m.chapter]?.title}</bdi></span>
                  <span lang="ar" dir="rtl" className="ar">{printed(m.text)}</span>
                </button>
                <button className="icon-only" aria-label={`Remove the bookmark${n === undefined ? "" : ` on page ${n - front + 1}`}`} onClick={() => changeMarks((all) => all.filter((x) => markId(x) !== markId(m)))}><Icon name="mark" filled /></button>
              </li>
            );
          })}
        </ul>
      ) : <p className="soft">No bookmarks yet. Tap the ribbon at the top of a page to keep it here.</p>}
    </nav>
  ) : panel === "pages" ? (
    <div className="menu" role="group" aria-label="Pages">
      <div className="head"><h2>Go to a page</h2><button className="icon-only" aria-label="Close" onClick={() => setPanel(undefined)}><Icon name="close" /></button></div>
      <div className="leaves" dir="rtl">
        {around.map((n) => (
          <button key={n} aria-label={`${pageName(n)}${ribbons.has(n) ? ", bookmarked" : ""}`} aria-current={n >= shown && n < shown + sides ? "page" : undefined} onClick={() => { toPage(n - (n % sides)); setPanel(undefined); }}>
            <i className={n < front || heads.has(n) ? "lines headed" : "lines"} aria-hidden="true" />
            <span aria-hidden="true">{n < front ? "" : arabic(n - front + 1)}</span>
            {ribbons.has(n) && <Icon name="mark" filled />}
          </button>
        ))}
      </div>
      <input
        type="range" dir="rtl" style={{ "--at": shown / Math.max(1, (all ?? 1) - 1) } as React.CSSProperties} aria-label="Page" min={0} max={Math.max(1, (all ?? 1) - 1)} step={1} value={shown} disabled={all === undefined}
        onChange={(e) => drag(Number(e.target.value))} onPointerUp={drop} onKeyUp={drop} onBlur={drop}
      />
      <p className="where">{label}</p>
    </div>
  ) : panel === "text" ? (
    <div className="menu" role="group" aria-label="Text settings">
      <div className="head"><h2>Text</h2><button className="icon-only" aria-label="Close" onClick={() => setPanel(undefined)}><Icon name="close" /></button></div>
      <TextSize settings={settings} change={change} />
      <Choice name="theme" legend="Appearance" options={THEMES} value={settings.theme} set={(theme) => change({ theme })} />
      {(book.source || book.credits || book.own) && (
        <p className="credits">{book.source && <><a href={book.source} target="_blank" rel="noreferrer">Where this text comes from</a>. </>}{book.credits}{book.own && " Rough English by the Firefox translation model (MPL 2.0), made on this device."}</p>
      )}
    </div>
  ) : undefined;
  const card = picked && token && spot && (
    <WordCard key={picked.join()} place={spot} tokens={tokens!} at={picked[2]} entry={text!.entries[token[3]]} book={book.titleEn ?? book.title} close={() => setPicked(undefined)} step={(way) => step(picked, way)} spot={picked.join()} bookId={book.id} correct={correct} settings={settings} change={change} />
  );

  return (
    // a full page has words everywhere, so a tap where the tools were brings them back too
    <div className={`reader${bars || sides === 2 ? "" : " bare"}${docked ? " docked" : ""}`} onClick={(e) => { if (!bars && (e.target as HTMLElement).matches(".reader, .pager")) setBars(true); }}>
      <header>
        <button className="tool back" aria-label="Home" onClick={close}><Icon name="back" /><span>Your books</span></button>
        <bdi className="ar name" lang="ar">{section && sides === 1 ? book.chapters[mainOf(book, chapter!)].title : book.title}</bdi>
        <div className="tools" role="toolbar" aria-label="Reading tools">
          <button className="tool" aria-expanded={panel === "contents" || panel === "marks"} onClick={() => show("contents")}><Icon name="contents" /><span>Contents</span></button>
          {(translated >= 0 || book.own) && <button className="tool globe" aria-pressed={!!english} disabled={!section} onClick={() => (globe === undefined ? toggleGlobe(0) : setGlobe(undefined))}><Icon name="globe" /><span>English</span></button>}
          <TashkilTool on={settings.tashkil} set={(tashkil) => change({ tashkil })} />
          <button className="tool" aria-expanded={panel === "text"} onClick={() => show("text")}><Icon name="text" /><span>Text</span></button>
        </div>
        <button className="ribbon" aria-label={marked ? "Remove the bookmark" : "Bookmark this page"} aria-pressed={marked} disabled={!marked && !ribbon.can} onClick={toggleMark}><Icon name="mark" filled={marked} /></button>
      </header>
      {failed && <p role="alert" className="error lost">The bookmark couldn't be saved on this device. It may be out of space.</p>}

      <div className="desk" ref={desk}>
        {g && texts && section !== undefined && (
          <div className={sides === 2 ? "stage two" : "stage one"} ref={stage} style={{ width: g.sides * g.paper, height: g.tall }} onPointerDown={down} onPointerUp={up} onPointerCancel={() => (touch.current = undefined)} onClick={click}>
            <div className="sheets" ref={sheets} lang="ar" dir="rtl">
              <div className="flow" ref={flow} style={{ ...flowStyle(g), transform: `translateX(${page * g.paper}px)` }}>
                {section === 0 ? (
                  <Front book={book} startOf={startOf} open={toChapter} />
                ) : (
                  texts.map((t, n) => {
                    const part = partAt(book, t.chapter), Head = headOf(book, t.chapter);
                    return (
                      <section key={t.chapter} data-chapter={t.chapter}>
                        {part && <div className="part-page">{part}</div>}
                        <Head>{book.chapters[t.chapter].title}</Head>
                        {t.raw && <Waiting status={status} retry={() => prepareBook(book, t.chapter)} />}
                        {t.raw?.map((p, i) => <p key={`raw-${i}`} data-para={i}>{p}</p>)}
                        {t.paras.map((p, i) => (
                          <Paragraph key={i} tokens={p} index={i} tashkil={settings.tashkil} picked={picked?.[0] === t.chapter && picked[1] === i ? picked[2] : -1} saved={saved?.[n][i] ?? ""} />
                        ))}
                      </section>
                    );
                  })
                )}
                <i className="end" />
              </div>
              {section > 0 && g.head > 40 && Array.from({ length: sides }, (_, i) => (
                <div key={i} className="margins" style={{ width: g.paper, right: i * g.paper, paddingInline: g.edge }}>
                  <span>{sides === 2 && i === 0 ? book.title : book.chapters[mainOf(book, chapterAt(section, page + i))].title}</span>
                  <span>{number !== undefined && arabic(number + i)}</span>
                </div>
              ))}
            </div>
            {english && (
              // beside its page where two are open, and otherwise in its place
              <aside key={`${section}-${page}`} className="english" lang="en" aria-label="This page in English" style={{ width: g.paper, left: sides === 2 && side === 1 ? g.paper : 0, paddingInline: g.edge }}>
                {sides === 2 && (
                  <div className="pair" role="group" aria-label="Which page">
                    {["Left page", "Right page"].map((name, i) => <button key={name} aria-pressed={side === 1 - i} onClick={() => toggleGlobe(1 - i)}>{name}</button>)}
                  </div>
                )}
                {english.rough && english.editing && (
                  <button className="edit" onClick={() => setEditing(english.editing)}><Icon name="pen" />Edit</button>
                )}
                {english.rough && (english.missing || english.others || !english.yours) && <Rough state={rough.state} missing={english.missing} waiting={!!texts?.some((t) => t.raw)} arabic={english.arabic} small={settings.smallWarning} shrink={() => change({ smallWarning: true })} start={rough.start} />}
                {english.pieces.map((p, i) => (p.title ? <h3 key={i}>{p.title}</h3> : <p key={i}>{p.text}</p>))}
                {english.missing && !english.rough && (
                  <p className="note">{english.pieces.length ? "The rest of this page" : "This page"} isn't in English yet.{startOf(translated + 1) !== undefined && ` So far the English goes up to page ${startOf(translated + 1)! - 1}.`}</p>
                )}
                {english.pieces.length > 0 && !english.rough && <p className="note">Translated by Claude, so it can be wrong.</p>}
                {english.editing?.yours && <p className="note">You edited the English on this page.</p>}
              </aside>
            )}
          </div>
        )}
        <div className="hidden" ref={hidden} lang="ar" dir="rtl" aria-hidden="true" />
      </div>

      {editing && texts && (
        <EditEnglish
          book={book.id}
          texts={texts}
          now={editing}
          done={(next) => {
            if (next) setEdits(next);
            setEditing(undefined);
          }}
        />
      )}

      <footer className="pager">
        <button className="arrow" aria-label="Next page" disabled={atEnd} onClick={() => turn(true)}><Icon name="back" /></button>
        <button className="where" aria-expanded={panel === "pages"} onClick={() => show("pages")}><span role="status">{label}</span></button>
        <button className="arrow back" aria-label="Previous page" disabled={!value} onClick={() => turn(false)}><Icon name="back" /></button>
      </footer>

      {/* until the first word is tapped. Beside a docked panel the panel says it */}
      {!!section && !docked && !settings.tappedWord && !words.length && !picked && !english && !panel && !tip && <p className="tip first">Tap any word to see its meaning</p>}
      <p className="tip" role="status">{tip && !bars && sides === 1 && "Tap the top or bottom of the screen to bring the buttons back."}</p>

      {docked ? (
        <aside className="beside">{menu ?? (card || <div className="hint"><h2>Tap any word</h2><p className="soft">Its meaning, root and grammar show here, so nothing covers the page.</p></div>)}</aside>
      ) : (
        <>
          {panel && <div className="scrim" onClick={() => setPanel(undefined)} />}
          {menu}
          {card}
        </>
      )}
    </div>
  );
}

interface TocProps {
  book: Book;
  current?: number;
  startOf: (chapter: number) => number | undefined;
  open: (chapter: number) => void;
  /** also list the smaller headings of one chapter at a time */
  smaller?: boolean;
}

function Toc({ book, current, startOf, open, smaller }: TocProps) {
  const here = useRef<HTMLLIElement>(null);
  const [wide, setWide] = useState(current === undefined ? undefined : mainOf(book, current));
  useEffect(() => {
    here.current?.scrollIntoView({ block: "center" });
  }, []);
  return (
    <ol className="toc" lang="ar" dir="rtl">
      {book.chapters.flatMap((c, i) => {
        const main = mainOf(book, i);
        if (c.sub && (!smaller || main !== wide)) return [];
        const part = partAt(book, i), page = startOf(i), more = smaller && !c.sub && book.chapters[i + 1]?.sub;
        const line = (
          <li key={i} ref={i === current ? here : undefined} className={c.sub ? "sub" : undefined}>
            {more && <button className="more" aria-label={`Smaller headings of ${c.title}`} aria-expanded={wide === i} onClick={() => setWide(wide === i ? undefined : i)}>{wide === i ? "−" : "+"}</button>}
            <button aria-current={i === current ? "true" : undefined} onClick={() => open(i)}>
              <span>{c.title}</span><i aria-hidden="true" /><b>{page === undefined ? "" : arabic(page)}</b>
            </button>
          </li>
        );
        return part ? [<li key={`part-${i}`} className="toc-part">{part}</li>, line] : [line];
      })}
    </ol>
  );
}

function Front(props: TocProps) {
  const { book } = props;
  return (
    <>
      <div className="title-page">
        <div className="frame">
          <h1>{book.title}</h1>
          <Star />
          {book.author && <p>{book.author}</p>}
        </div>
      </div>
      <h2>المحتويات</h2>
      <Toc {...props} />
    </>
  );
}
