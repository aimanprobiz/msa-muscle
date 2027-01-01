import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Book } from "./book";
import { tokenize } from "./prep/arabic";
import { checkPages } from "./prep/desk";
import { joinPages, toParts } from "./prep/layout";
import { drawPage, openPdf, pagePicture, PdfError, type Opened } from "./prep/pdf";
import { readScan, type Reading } from "./prep/read-scan";
import { drawShot, shotPicture, type Shot } from "./prep/shot";
import { Photos } from "./Photos";
import { saveBook, savePart } from "./store";

/** Above this share of words that the dictionary doesn't know, the PDF's own text is damaged. Good books stay near 2%. */
const POOR = 0.08;
/** In a scan the list also holds words that the readings disagreed on. */
const POOR_SCAN = 0.25;
const isPoor = (p: Page) => p.words >= 20 && p.unknown.length > (p.scanned ? POOR_SCAN : POOR) * p.words;

const CREDITS = "Tashkil by CATT (Apache 2.0). Word data from Camel Morph MSA, CAMeL Lab (CC BY 4.0). Both were added automatically on this device and can be wrong.";
const SCANNED = " The text was read from pictures of the pages by Tesseract (Apache 2.0), so some words can be misread.";

interface Page {
  text: string;
  words: number;
  unknown: string[];
  /** read from a picture */
  scanned?: boolean;
}

/** What reading a page takes, before the first page has shown it. */
const minutes = (s: number) => (s < 50 ? "less than a minute" : `about ${Math.max(1, Math.round(s / 60))} ${Math.round(s / 60) <= 1 ? "minute" : "minutes"}`);

interface Props {
  /** the PDF, or nothing to paste a text */
  file?: File;
  /** start from photos of pages */
  photos?: boolean;
  close: () => void;
  done: (b: Book) => void;
}

export function Import({ file, photos, close, done }: Props) {
  const [step, setStep] = useState(file ? "Opening the PDF…" : "");
  const [error, setError] = useState<string>();
  const [pdf, setPdf] = useState<Opened>();
  const [pages, setPages] = useState<Page[]>(file ? [] : [{ text: "", words: 0, unknown: [] }]);
  const [title, setTitle] = useState("");
  const [at, setAt] = useState(0);
  const [range, setRange] = useState<[number, number]>([1, 1]);
  const [saving, setSaving] = useState(false);
  /** the pages are pictures: choose which to read */
  const [scan, setScan] = useState(!!photos);
  const [shots, setShots] = useState<Shot[]>([]);
  const [reading, setReading] = useState<{ news: string; share: number; some: boolean }>();
  const job = useRef<Reading>(undefined);
  useEffect(() => () => job.current?.stop(false), []);

  useEffect(() => {
    if (!file) return;
    let live = true;
    let doc: Opened["doc"] | undefined;
    const say = (s: string) => live && setStep(s);
    (async () => {
      const got = await openPdf(file, (n, of) => say(`Reading page ${n} of ${of}…`));
      doc = got.doc;
      if (!live) return void doc.loadingTask.destroy();
      if (got.arabic < 20 * Math.min(got.pages.length, 10)) {
        setTitle(got.title);
        setPages(got.pages.map(() => ({ text: "", words: 0, unknown: [] })));
        setRange([1, got.pages.length]);
        setPdf(got);
        setScan(true);
        setStep("");
        return;
      }
      say("Checking the words…");
      const checked = await checkPages(got.pages, (n) =>
        say(n.stage === "download" ? `Downloading the dictionary, only this once… ${Math.round(n.share * 100)}%` : `Checking the words… ${Math.round(n.share * 100)}%`),
      );
      if (!live) return;
      const first = Math.max(0, checked.findIndex((p) => p.words >= 20));
      setPages(checked);
      setTitle(got.title);
      setPdf(got);
      setRange([first + 1, checked.length]);
      setAt(first);
      setStep("");
    })().catch((e) => {
      if (!live) return;
      if (e instanceof PdfError) setError(e.message);
      else if (e === "download") setError("The dictionary couldn't be downloaded. Connect to the internet and add the PDF again. The app needs this download only once.");
      else setError("Something went wrong while reading this PDF. Try adding it again.");
    });
    return () => {
      live = false;
      void doc?.loadingTask.destroy();
    };
  }, [file]);

  const readPages = useCallback(async () => {
    if (!pdf && !shots.length) return;
    const [first, last] = pdf ? range : [1, shots.length];
    const all = last - first + 1;
    let began = 0;
    setError(undefined);
    setReading({ news: "Getting ready…", share: 0, some: false });
    const mine = (job.current = readScan(pdf ? (n) => pagePicture(pdf.doc, n) : async (n) => ({ ...(await shotPicture(shots[n - 1])), corners: shots[n - 1].corners }), first, last, (n) => {
      if ("download" in n) return setReading({ news: `Downloading the page reader, only this once… ${Math.round(n.download * 100)}%`, share: 0, some: false });
      // the first page also waits for the download, so the time is measured from there
      if (n.read === 1) began = Date.now();
      const left = n.read > 2 ? `, ${minutes(((Date.now() - began) / 1000 / (n.read - 1)) * (all - n.read))} left` : "";
      setReading({ news: `Read ${n.read} of ${all} ${all === 1 ? "page" : "pages"}${n.read < all ? left : ""}`, share: n.read / all, some: true });
    }));
    try {
      const got = await mine.pages;
      const checked = await checkPages(got.map((p) => p.paras), undefined, true);
      const gap = got.findIndex((p) => p.missing);
      setPages((old) => (pdf ? old : shots.map((): Page => ({ text: "", words: 0, unknown: [] }))).map((p, i) => {
        const k = i - first + 1;
        if (!got[k] || got[k].missing) return p;
        return { ...checked[k], unknown: [...new Set([...got[k].doubt, ...checked[k].unknown])], scanned: true };
      }));
      setRange([first, first + (gap < 0 ? got.length : Math.max(1, gap)) - 1]);
      setAt(first - 1);
      setScan(false);
    } catch (e) {
      if (e === "stopped") return;
      setError(e === "download" ? "The page reader couldn't be downloaded. Connect to the internet and try again. The app needs this download only once." : `The pages couldn't be read. Try fewer ${pdf ? "pages" : "photos"} at a time.`);
    } finally {
      setReading(undefined);
    }
  }, [pdf, range, shots]);

  /** draws the picture of a page, when there is one */
  const draw = useMemo<Draw | undefined>(
    () => (pdf ? (n, c, w) => drawPage(pdf.doc, n, c, w) : photos ? (n, c, w) => drawShot(shots[n - 1], c, w) : undefined),
    [pdf, photos, shots],
  );

  const chosen = useMemo(() => pages.slice(range[0] - 1, Math.max(range[0], range[1])), [pages, range]);
  const poor = useMemo(() => chosen.filter(isPoor).length, [chosen]);
  const words = useMemo(() => chosen.reduce((n, p) => n + tokenize(p.text).length, 0), [chosen]);

  async function start() {
    const parts = toParts(joinPages(chosen.map((p) => p.text)));
    if (!parts.length || !words) return setError("There is no Arabic text here yet.");
    setSaving(true);
    try {
      const book: Book = {
        format: "msa-muscle-book", version: 1, own: true, id: `own-${crypto.randomUUID()}`,
        title: title.trim() || parts[0].title, credits: CREDITS + (chosen.some((p) => p.scanned) ? SCANNED : ""), entries: [],
        chapters: parts.map((p) => ({ title: p.title, paras: [] })),
      };
      for (const [i, p] of parts.entries()) await savePart(book.id, i, { raw: p.paras });
      await saveBook(book);
      navigator.storage?.persist?.().catch(() => {});
      done(book);
    } catch {
      setSaving(false);
      setError("The book couldn't be saved on this device. It may be out of space.");
    }
  }

  const page = pages[at];
  if (step || (file && !pdf)) {
    return (
      <main className="screen">
        <h1>{file?.name}</h1>
        {error ? <p role="alert" className="error">{error}</p> : <p className="lead" role="status">{step}</p>}
        <button className="line" onClick={close}>{error ? "Back to Home" : "Cancel"}</button>
      </main>
    );
  }

  if (scan) {
    return (
      <main className="import scan">
        <div className="bar"><button className="line" onClick={() => (reading ? job.current?.stop(false) : close())}>Cancel</button></div>
        <h1>{pdf ? "Read this scan" : "Photograph pages"}</h1>
        {pdf && <p className="lead">
          The pages of this PDF are pictures. The app can read the words from them on this device. Expect some misread words, mostly in old print and in text with full tashkil. You can compare each page with its picture afterwards.
        </p>}
        {reading ? (
          <div className="reading">
            <p role="status">{reading.news}</p>
            <div className="progress"><i style={{ width: `${100 * reading.share}%` }} /></div>
            <p className="soft">Keep this page open while the app reads.</p>
            {reading.some && <button className="line" onClick={() => job.current?.stop(true)}>Stop and use these pages</button>}
          </div>
        ) : !pdf ? (
          <>
            <Photos shots={shots} set={setShots} read={readPages} />
            {error && <p role="alert" className="error">{error}</p>}
          </>
        ) : (
          <>
            <div className="fields">
              <Num label="First page" value={range[0]} max={pages.length} set={(n) => { setRange([n, Math.max(n, range[1])]); setAt(n - 1); }} />
              <Num label="Last page" value={range[1]} max={pages.length} set={(n) => { setRange([Math.min(n, range[0]), n]); setAt(n - 1); }} />
            </div>
            <p className="soft">A page takes a few seconds on a computer and longer on a phone, so a long book is best read a chapter at a time.</p>
            {error && <p role="alert" className="error">{error}</p>}
            <button className="main" onClick={readPages}>Read {range[1] - range[0] + 1} {range[0] === range[1] ? "page" : "pages"}</button>
          </>
        )}
        {pdf && draw && <PageImage draw={draw} n={at + 1} />}
      </main>
    );
  }

  const go = (n: number) => setAt(Math.min(pages.length - 1, Math.max(0, n)));
  return (
    <main className="import">
      <div className="bar">
        <button className="line" onClick={close}>Cancel</button>
        <button className="main" onClick={start} disabled={saving || !words}>Start reading</button>
      </div>
      <h1>{draw ? "Check the text" : "Paste a text"}</h1>
      <p className="lead">
        {draw
          ? "Compare the text with the page and fix what is wrong. You can also start straight away. The app adds the tashkil next."
          : "Paste Arabic text here. The app adds the tashkil next."}{" "}
        A line that starts with # opens a new chapter.
      </p>
      <div className="fields">
        <label>Title<input dir="auto" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        {pages.length > 1 && (
          <>
            <Num label="First page" value={range[0]} max={pages.length} set={(n) => { setRange([n, Math.max(n, range[1])]); go(n - 1); }} />
            <Num label="Last page" value={range[1]} max={pages.length} set={(n) => { setRange([Math.min(n, range[0]), n]); }} />
          </>
        )}
      </div>
      {poor > 0 && (
        <p className="poor">
          {poor === 1 ? "One page has" : `${poor} of ${chosen.length} pages have`} many words that look wrong. {chosen.some((p) => p.scanned) ? "The pictures are hard to read there" : "The text inside this PDF is damaged there, as happens with scanned books"}, so check those pages or choose others.{" "}
          {pdf && !chosen.some((p) => p.scanned) && <button className="line" onClick={() => setScan(true)}>Read the pictures instead</button>}
          {photos && <button className="line" onClick={() => setScan(true)}>Back to the photos</button>}
        </p>
      )}
      {error && <p role="alert" className="error">{error}</p>}

      {pages.length > 1 && (
        <div className="turn">
          <button className="line" disabled={at === 0} onClick={() => go(at - 1)}>Previous</button>
          <span role="status">Page {at + 1} of {pages.length}{isPoor(page) && ", many words look wrong"}</span>
          <button className="line" disabled={at + 1 === pages.length} onClick={() => go(at + 1)}>Next</button>
        </div>
      )}
      <div className={draw ? "sides" : undefined}>
        {draw && <PageImage draw={draw} n={at + 1} />}
        <div>
          <textarea
            lang="ar"
            dir="rtl"
            aria-label={draw ? `Text of page ${at + 1}` : "Arabic text"}
            placeholder={draw ? "No Arabic text on this page" : "الصق النص العربي هنا"}
            value={page.text}
            onChange={(e) => setPages(pages.map((p, i) => (i === at ? { ...p, text: e.target.value } : p)))}
          />
          {page.unknown.length > 0 && (
            <p className="look">
              {page.scanned ? "Check these words first, since they may be misread:" : "Not in the dictionary, so check them first. Names are often fine:"}{" "}
              <bdi lang="ar" dir="rtl" className="ar">{page.unknown.filter((w) => page.text.includes(w)).join("، ")}</bdi>
            </p>
          )}
        </div>
      </div>
    </main>
  );
}

/** A number field that waits until you finish typing. */
function Num({ label, value, max, set }: { label: string; value: number; max: number; set: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const finish = () => {
    const n = Math.min(max, Math.max(1, Math.round(Number(text)) || value));
    setText(String(n));
    if (n !== value) set(n);
  };
  return (
    <label className="num">
      {label}
      <input inputMode="numeric" value={text} onChange={(e) => setText(e.target.value)} onBlur={finish} onKeyDown={(e) => e.key === "Enter" && finish()} />
    </label>
  );
}

type Draw = (n: number, canvas: HTMLCanvasElement, width: number) => () => void;

function PageImage({ draw, n }: { draw: Draw; n: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current;
    return c ? draw(n, c, c.parentElement!.clientWidth) : undefined;
  }, [draw, n]);
  // a new canvas for each page, because a stopped drawing can still hold the old one
  return <div className="sheet"><canvas key={n} ref={canvas} role="img" aria-label={`Picture of page ${n}`} /></div>;
}
