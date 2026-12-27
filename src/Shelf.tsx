import { useEffect, useState } from "react";
import { parseBook, type Book } from "./book";
import { Colours } from "./Colours";
import { forgetBook } from "./prep/desk";
import { loadSample, SAMPLES } from "./samples";
import { loadPlace, removeBook, saveBook, type Place, type Settings } from "./store";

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
  const [places, setPlaces] = useState<Record<string, Place | undefined>>({});

  useEffect(() => {
    Promise.all(books.map(async (b) => [b.id, await loadPlace(b.id)] as const)).then((p) => setPlaces(Object.fromEntries(p))).catch(() => {});
  }, [books]);

  async function add(load: Promise<Book>, sorry: string) {
    setError(undefined);
    try {
      const book = await load;
      await saveBook(book).catch(() => Promise.reject(new Error("The book couldn't be saved on this device. It may be out of space.")));
      navigator.storage?.persist?.().catch(() => {});
      await refresh();
      open(book.id);
    } catch (e) {
      setError(sorry || (e instanceof Error ? e.message : ""));
    }
  }

  async function remove(b: Book) {
    if (b.own && !confirm(`Remove "${b.title}" from this device? Your corrections to its text go too. Words you saved from it stay.`)) return;
    forgetBook(b.id);
    await removeBook(b.id);
    await refresh();
  }

  const samples = SAMPLES.filter((s) => !books.some((b) => b.id === s.id));
  return (
    <main className="screen">
      <h1>Your books</h1>
      {books.length === 0 && <p className="lead">Start with a sample below, or add a PDF with Arabic text. The app adds the tashkil and explains every word.</p>}
      {error && <p role="alert" className="error">{error}</p>}
      {books.length > 0 && (
        <ul className="list">
          {books.map((b) => (
            <li key={b.id}>
              <button className="open" onClick={() => open(b.id)}>
                <span lang="ar" dir="auto" className="ar">{b.title}</span>
                <span className="soft">{where(b, places[b.id])}</span>
              </button>
              <button className="quiet" onClick={() => remove(b)}>Remove<span className="sr"> {b.titleEn ?? b.title}</span></button>
            </li>
          ))}
        </ul>
      )}
      <div className="adds">
        <label className="add">
          Add a PDF
          <input type="file" accept=".pdf,application/pdf" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) bring(f); }} />
        </label>
        <button className="line" onClick={() => bring()}>Paste a text</button>
        <label className="add line">
          Add a book file
          <input type="file" accept=".json,application/json" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void add(f.text().then(parseBook), ""); }} />
        </label>
      </div>

      {samples.length > 0 && (
        <section>
          <h2>Sample readings</h2>
          <ul className="list">
            {samples.map((s) => (
              <li key={s.id}>
                <button className="open" onClick={() => void add(loadSample(s.file), "The sample couldn't be opened. Connect to the internet and try again.")}>
                  <span lang="ar" dir="rtl" className="ar">{s.title}</span>
                  <span className="soft">{s.about}. {s.words} words</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Colours settings={settings} change={change} />
    </main>
  );
}

function where(b: Book, p?: Place): string {
  const of = b.chapters.length;
  const name = b.titleEn ? `${b.titleEn}. ` : "";
  if (!p || (p.chapter === 0 && p.para === 0)) return `${name}${of === 1 ? "1 chapter" : `${of} chapters`}`;
  return `${name}You are in chapter ${Math.min(p.chapter + 1, of)} of ${of}`;
}
