import { useCallback, useEffect, useState } from "react";
import { parseBook, type Book } from "./book";
import { Reader } from "./Reader";
import { defaults, listBooks, loadSettings, removeBook, saveBook, saveSettings, type Settings } from "./store";

export function App() {
  const [books, setBooks] = useState<Book[]>();
  const [openId, setOpenId] = useState<string>();
  const [settings, setSettings] = useState<Settings>(defaults);
  const [error, setError] = useState<string>();

  useEffect(() => {
    Promise.all([listBooks(), loadSettings()])
      .then(([b, s]) => {
        setSettings(s);
        setBooks(b);
        if (b.length === 1) setOpenId(b[0].id);
      })
      .catch(() => {
        setBooks([]);
        setError("This browser won't let the app save on your device, so books can't be kept. Private windows often do this.");
      });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === "auto") delete root.dataset.theme;
    else root.dataset.theme = settings.theme;
  }, [settings.theme]);

  const change = useCallback((patch: Partial<Settings>) => {
    setSettings((old) => {
      const next = { ...old, ...patch };
      saveSettings(next).catch(() => {});
      return next;
    });
  }, []);

  async function add(file: File | undefined) {
    if (!file) return;
    setError(undefined);
    try {
      const book = parseBook(await file.text());
      await saveBook(book);
      navigator.storage?.persist?.().catch(() => {});
      setBooks(await listBooks());
      setOpenId(book.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The book couldn't be saved on this device.");
    }
  }

  if (!books) return null;
  const book = books.find((b) => b.id === openId);
  if (book) return <Reader key={book.id} book={book} settings={settings} change={change} close={() => setOpenId(undefined)} />;

  return (
    <main className="shelf">
      <h1>Your books</h1>
      {books.length === 0 && (
        <p className="lead">Add a prepared book file once. After that it stays on this device and opens without internet.</p>
      )}
      <ul>
        {books.map((b) => (
          <li key={b.id}>
            <button className="open" onClick={() => setOpenId(b.id)}>
              <span lang="ar" dir="rtl" className="ar">{b.title}</span>
              <span>{b.titleEn}</span>
            </button>
            <button
              className="quiet"
              onClick={async () => {
                await removeBook(b.id);
                setBooks(await listBooks());
              }}
            >
              Remove<span className="sr"> {b.titleEn ?? b.title}</span>
            </button>
          </li>
        ))}
      </ul>
      <label className="add">
        Add a book file
        <input type="file" accept=".json,application/json" onChange={(e) => { add(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      {error && <p role="alert" className="error">{error}</p>}
    </main>
  );
}
