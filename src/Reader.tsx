import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Book, Token } from "./book";
import { loadPlace, savePlace, type Settings } from "./store";
import { WordCard } from "./WordCard";

interface Props {
  book: Book;
  settings: Settings;
  change: (patch: Partial<Settings>) => void;
  close: () => void;
}

const Paragraph = memo(function Paragraph({ tokens, index, tashkil, picked }: { tokens: Token[]; index: number; tashkil: boolean; picked: number }) {
  return (
    <p data-para={index}>
      {tokens.map((t, i) => (
        <span key={i}>
          {t[0]}
          <span
            role="button"
            tabIndex={i === (picked < 0 ? 0 : picked) ? 0 : -1}
            aria-pressed={i === picked}
            data-word={i}
            className={t[4]?.u ? "w unsure" : "w"}
          >
            {tashkil ? t[2] : t[1]}
          </span>
          {t[4]?.z}
        </span>
      ))}
    </p>
  );
});

export function Reader({ book, settings, change, close }: Props) {
  const [chapter, setChapter] = useState<number>();
  const [picked, setPicked] = useState<[para: number, word: number]>();
  const [menu, setMenu] = useState(false);
  const page = useRef<HTMLElement>(null);
  const target = useRef(0);

  useEffect(() => {
    loadPlace(book.id)
      .catch(() => undefined)
      .then((p) => {
        const ok = p && book.chapters[p.chapter];
        target.current = ok ? p.para : 0;
        setChapter(ok ? p.chapter : 0);
      });
  }, [book]);

  // Return to the saved paragraph once the Arabic font has set the line heights.
  useLayoutEffect(() => {
    if (chapter === undefined) return;
    const go = () => {
      if (target.current === 0) window.scrollTo(0, 0);
      else page.current?.querySelector(`[data-para="${target.current}"]`)?.scrollIntoView({ block: "start" });
    };
    go();
    document.fonts.ready.then(go);
  }, [chapter]);

  useEffect(() => {
    if (chapter === undefined) return;
    let timer = 0;
    const note = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        const paras = [...(page.current?.querySelectorAll<HTMLElement>("[data-para]") ?? [])];
        const first = paras.findIndex((p) => p.getBoundingClientRect().bottom > 90);
        const para = window.scrollY < 40 ? 0 : Math.max(first, 0);
        savePlace(book.id, { chapter, para }).catch(() => {});
      }, 250);
    };
    note();
    window.addEventListener("scroll", note, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", note);
    };
  }, [book, chapter]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setPicked(undefined);
      setMenu(false);
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);

  if (chapter === undefined) return null;
  const ch = book.chapters[chapter];

  function turn(to: number) {
    target.current = 0;
    setPicked(undefined);
    setMenu(false);
    setChapter(to);
  }

  function wordAt(el: EventTarget): [number, number] | undefined {
    const w = (el as HTMLElement).closest?.<HTMLElement>("[data-word]");
    const p = w?.closest<HTMLElement>("[data-para]");
    return w && p ? [Number(p.dataset.para), Number(w.dataset.word)] : undefined;
  }

  function pick(at: [number, number]) {
    setMenu(false);
    setPicked((old) => (old && old[0] === at[0] && old[1] === at[1] ? undefined : at));
    // Keep the word visible above the card on a phone.
    requestAnimationFrame(() =>
      page.current?.querySelector(`[data-para="${at[0]}"] [data-word="${at[1]}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }),
    );
  }

  function keys(e: React.KeyboardEvent) {
    const at = wordAt(e.target);
    if (!at) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(at);
      return;
    }
    const step = e.key === "ArrowLeft" ? 1 : e.key === "ArrowRight" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    let [p, w] = [at[0], at[1] + step];
    if (w < 0 && p > 0) w = ch.paras[--p].length - 1;
    else if (w >= ch.paras[p].length && p + 1 < ch.paras.length) [p, w] = [p + 1, 0];
    page.current?.querySelector<HTMLElement>(`[data-para="${p}"] [data-word="${w}"]`)?.focus();
    if (picked && ch.paras[p][w]) setPicked([p, w]);
  }

  const token = picked && ch.paras[picked[0]]?.[picked[1]];

  return (
    <div className={token ? "reader has-card" : "reader"}>
      <header>
        <button className="quiet" onClick={close}>Books</button>
        <button className="switch" role="switch" aria-checked={settings.tashkil} onClick={() => change({ tashkil: !settings.tashkil })}>
          <span>Tashkil</span>
          <i aria-hidden="true" />
        </button>
        <button className="quiet" aria-expanded={menu} onClick={() => setMenu(!menu)}>Contents and text</button>
      </header>

      {menu && (
        <nav className="menu" aria-label="Contents and text settings">
          <ol lang="ar" dir="rtl">
            {book.chapters.map((c, i) => (
              <li key={i}>
                <button aria-current={i === chapter ? "true" : undefined} onClick={() => turn(i)}>{c.title}</button>
              </li>
            ))}
          </ol>
          <div className="row">
            <span>Text size</span>
            <button aria-label="Smaller text" disabled={settings.size <= 22} onClick={() => change({ size: settings.size - 2 })}>−</button>
            <button aria-label="Larger text" disabled={settings.size >= 46} onClick={() => change({ size: settings.size + 2 })}>+</button>
          </div>
          <label className="row">
            Colours
            <select value={settings.theme} onChange={(e) => change({ theme: e.target.value as Settings["theme"] })}>
              <option value="auto">Same as device</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
          {book.credits && <p className="credits">{book.credits}</p>}
        </nav>
      )}

      <article
        ref={page}
        lang="ar"
        dir="rtl"
        style={{ fontSize: settings.size }}
        onClick={(e) => {
          const at = wordAt(e.target);
          if (at) pick(at);
          else setPicked(undefined);
        }}
        onKeyDown={keys}
      >
        <h1>{ch.title}</h1>
        {ch.paras.map((p, i) => (
          <Paragraph key={`${chapter}-${i}`} tokens={p} index={i} tashkil={settings.tashkil} picked={picked?.[0] === i ? picked[1] : -1} />
        ))}
        <footer lang="en" dir="ltr">
          {chapter > 0 && <button onClick={() => turn(chapter - 1)}>Previous chapter</button>}
          {chapter + 1 < book.chapters.length && <button onClick={() => turn(chapter + 1)}>Next chapter</button>}
        </footer>
      </article>

      {token && (
        <WordCard token={token} entry={book.entries[token[3]]} close={() => setPicked(undefined)} />
      )}
    </div>
  );
}
