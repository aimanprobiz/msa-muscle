import { useEffect, useState } from "react";
import { parseFile, type Book, type EnglishFile } from "./book";
import { Colours } from "./Colours";
import { Star } from "./Reader";
import { forgetBook } from "./prep/desk";
import { loadPlace, removeBook, saveBook, saveEnglish, type Place, type Settings } from "./store";

interface Props {
  books: Book[];
  settings: Settings;
  change: (patch: Partial<Settings>) => void;
  /** read the list of books again */
  refresh: () => Promise<void>;
  open: (id: string) => void;
  /** a PDF, or nothing to paste a text */
  bring: (file?: File) => void;
}

export function Shelf({ books, settings, change, refresh, open, bring }: Props) {
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [places, setPlaces] = useState<Record<string, Place | undefined>>({});

  useEffect(() => {
    Promise.all(books.map(async (b) => [b.id, await loadPlace(b.id)] as const)).then((p) => setPlaces(Object.fromEntries(p))).catch(() => {});
  }, [books]);

  async function add(load: Promise<Book | EnglishFile>) {
    setError(undefined);
    setBusy(true);
    try {
      const file = await load;
      if (file.format === "msa-muscle-english") await saveEnglish(file);
      else await saveBook(file).catch(() => Promise.reject(new Error("The book couldn't be saved on this device. It may be out of space.")));
      navigator.storage?.persist?.().catch(() => {});
      await refresh();
      open(file.format === "msa-muscle-english" ? file.book : file.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The book couldn't be added.");
      setBusy(false);
    }
  }

  async function remove(b: Book) {
    if (b.own && !confirm(`Remove "${b.title}" from this device? Your corrections to its text go too. Words you saved from it stay.`)) return;
    forgetBook(b.id);
    await removeBook(b.id);
    await refresh();
  }

  return (
    <main className="screen">
      <h1>Your books</h1>
      {books.length === 0 && <p className="lead">Add your book file once, and the book stays on this device, also without internet. You can also add a PDF with Arabic text or paste a text: the app adds the tashkil and explains every word.</p>}
      {error && <p role="alert" className="error">{error}</p>}
      {books.length > 0 && (
        <ul className="covers">
          {books.map((b) => (
            <li key={b.id}>
              <button className="open" onClick={() => open(b.id)}>
                <Cover id={b.id} title={b.title} author={b.author} />
                <span className="soft">{where(b, places[b.id])}</span>
              </button>
              <button className="quiet" onClick={() => remove(b)}>Remove<span className="sr"> {b.titleEn ?? b.title}</span></button>
            </li>
          ))}
        </ul>
      )}
      <div className="adds">
        <label className="add">
          {busy ? "Opening the book…" : "Add a book file"}
          <input type="file" disabled={busy} accept=".json,application/json" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void add(f.text().then(parseFile)); }} />
        </label>
        <label className="add line">
          Add a PDF
          <input type="file" accept=".pdf,application/pdf" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) bring(f); }} />
        </label>
        <button className="line" onClick={() => bring()}>Paste a text</button>
      </div>

      <Colours settings={settings} change={change} />
    </main>
  );
}

const CLOTH = ["#2c5247", "#5b2a30", "#2b3f5c", "#5a4327"];

/** Cloth binding with a gold frame. A book always gets the same colour. */
function Cover({ id, title, author }: { id: string; title: string; author?: string }) {
  const cloth = CLOTH[[...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % CLOTH.length];
  return (
    <span className="cover" style={{ "--cloth": cloth, display: "block" } as React.CSSProperties} lang="ar" dir="auto">
      <span>
        <span className="ar">{title}</span>
        <Star />
        {author && <span className="ar by">{author}</span>}
      </span>
    </span>
  );
}

function where(b: Book, p?: Place): string {
  if (p?.page && p.of) return `Page ${p.page} of ${p.of}`;
  if (p && p.chapter > 0) return `Chapter ${p.chapter + 1} of ${b.chapters.length}`;
  return b.titleEn ?? "Not started yet";
}
