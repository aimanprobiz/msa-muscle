import { useEffect, useState } from "react";
import { mainOf, parseFile, type Book, type EnglishFile } from "./book";
import { Cover } from "./Cover";
import { forgetBook } from "./prep/desk";
import { AccountButton, Returning } from "./SignIn";
import { useWords } from "./saved";
import { loadPlace, removeBook, saveBook, saveEnglish, type Place } from "./store";
import { Bar, Icon, Sheet } from "./ui";

interface Props {
  books: Book[];
  /** words ready to review */
  due: number;
  /** read the list of books again */
  refresh: () => Promise<void>;
  open: (id: string) => void;
  /** a PDF, photos of pages, or nothing to paste a text */
  bring: (from: { file?: File; photos?: boolean }) => void;
}

export function Home({ books, due, refresh, open, bring }: Props) {
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [places, setPlaces] = useState<Record<string, Place | undefined>>();
  const [adding, setAdding] = useState(false);
  const [chosen, setChosen] = useState<Book>(); // the book whose options are open
  const saved = useWords().filter((w) => !w.gone).length;

  useEffect(() => {
    let live = true;
    Promise.all(books.map(async (b) => [b.id, await loadPlace(b.id)] as const))
      .then((p) => live && setPlaces(Object.fromEntries(p)))
      .catch(() => live && setPlaces({}));
    return () => { live = false; };
  }, [books]);

  async function add(load: Promise<Book | EnglishFile>) {
    setAdding(false);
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
    setChosen(undefined);
    forgetBook(b.id);
    await removeBook(b.id);
    await refresh();
  }

  if (!places) return null;
  const last = books.reduce<Book | undefined>((a, b) => (!a || (places[b.id]?.at ?? 0) > (places[a.id]?.at ?? 0) ? b : a), undefined);
  const others = books.filter((b) => b !== last);
  const ways = <Ways add={(f) => void add(f.text().then(parseFile))} bring={bring} />;
  const news = (
    <>
      {busy && <p role="status" className="lead">Opening the book…</p>}
      {error && <p role="alert" className="error">{error}</p>}
    </>
  );

  if (!last) {
    return (
      <main className="screen">
        <h1>Welcome</h1>
        <p className="lead">Read real Arabic books and tap any word to see its meaning, its root and how it is built.</p>
        {news}
        <Sample open={() => void add(loadSample())} />
        <section className="panel">
          <h2>Or add your own book</h2>
          {ways}
        </section>
        <Returning />
        <p className="soft small">Books work without internet. Have a backup? <a href="#/settings">Restore it in Settings</a>.</p>
      </main>
    );
  }

  return (
    <main className="screen">
      <div className="head top"><h1>Assalamu alaikum</h1><AccountButton /></div>
      {news}
      <Continue book={last} place={places[last.id]} open={() => open(last.id)} options={() => setChosen(last)} />
      {saved > 0 && (
        <a className={due ? "strip" : "strip calm"} href="#/review">
          <Icon name="review" />
          <span><b>{due ? `${due} ${due === 1 ? "word" : "words"} to review` : "Nothing to review now"}</b><span>{saved} saved {saved === 1 ? "word" : "words"}</span></span>
          <Icon name="ahead" />
        </a>
      )}

      <section className="panel">
        <div className="head">
          <h2>{others.length ? "Your other books" : "Read something else"}</h2>
          <button className="soft-button" onClick={() => setAdding(true)}><Icon name="add" />Add a book</button>
        </div>
        {others.length > 0 && <ul className="books">
          {others.map((b) => (
            <li key={b.id}>
              <button className="open" onClick={() => open(b.id)}>
                <Cover id={b.id} title={b.title} author={b.author} />
                <b><bdi>{b.titleEn ?? b.title}</bdi></b>
              </button>
              <span className="soft">{shareOf(places[b.id])}</span>
              <button className="icon-only" aria-label={`Options for ${b.titleEn ?? b.title}`} onClick={() => setChosen(b)}><Icon name="more" /></button>
            </li>
          ))}
        </ul>}
      </section>

      <Sheet open={adding} close={() => setAdding(false)} title="Add a book">{ways}</Sheet>
      <Sheet open={!!chosen} close={() => setChosen(undefined)} title={chosen?.titleEn ?? chosen?.title ?? ""}>
        <p className="lead">Removing the book takes it off this device, with your place in it{chosen?.own ? " and your corrections to its text" : ""}. The words you saved from it stay.</p>
        <button className="line wide danger" onClick={() => void remove(chosen!)}><Icon name="trash" />Remove from this device</button>
      </Sheet>
    </main>
  );
}

/** A story that comes with the app (prepare/sample.ts), for people who have no book yet. */
const loadSample = () =>
  import("./sample.json?raw").then((f) => parseFile(f.default), () => Promise.reject(new Error("The story couldn't be loaded. Connect to the internet and try again.")));

function Sample({ open }: { open: () => void }) {
  return (
    <section className="continue" aria-label="Try a short story" onClick={open}>
      <Cover id="sample-story" title="مكتبة جدي" author="قصة قصيرة" />
      <div>
        <h2>My grandfather's library</h2>
        <p className="now"><span>A short story in simple Arabic, with English</span></p>
      </div>
      <button className="main" onClick={(e) => { e.stopPropagation(); open(); }}><Icon name="book" />Try this story</button>
    </section>
  );
}

function Continue({ book, place, open, options }: { book: Book; place?: Place; open: () => void; options: () => void }) {
  const chapter = place && place.chapter >= 0 ? book.chapters[mainOf(book, Math.min(place.chapter, book.chapters.length - 1))] : undefined;
  return (
    <section className="continue" aria-label="Continue reading" onClick={open}>
      <Cover id={book.id} title={book.title} author={book.author} />
      <div>
        {book.titleEn && <h2><bdi>{book.titleEn}</bdi></h2>}
        {chapter ? (
          <p className="now"><bdi lang="ar" className="ar">{chapter.title}</bdi>{chapter.titleEn && <span>{chapter.titleEn}</span>}</p>
        ) : (
          <p className="now"><span>Not started yet</span></p>
        )}
        {place?.page && place.of ? (
          <>
            <Bar share={place.page / place.of} label="How far you are" />
            <p className="at">Page {place.page} of {place.of}</p>
          </>
        ) : null}
      </div>
      <button className="icon-only" aria-label={`Options for ${book.titleEn ?? book.title}`} onClick={(e) => { e.stopPropagation(); options(); }}><Icon name="more" /></button>
      <button className="main" onClick={(e) => { e.stopPropagation(); open(); }}><Icon name="book" />{chapter ? "Continue reading" : "Start the book"}</button>
    </section>
  );
}

const shareOf = (p?: Place) => (p?.page && p.of ? `${Math.max(1, Math.round((100 * p.page) / p.of))}% read` : "Not started yet");

/** The four ways to add a book. */
function Ways({ add, bring }: { add: (f: File) => void; bring: Props["bring"] }) {
  const pick = (then: (f: File) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) then(f);
  };
  return (
    <div className="ways">
      <h3>With full English</h3>
      <label>
        <Icon name="book" />
        <span><b>Add a book file</b><span className="soft">A book made for MSA Muscle</span></span>
        <input type="file" accept=".json,application/json" onChange={pick(add)} />
      </label>
      <h3>With rough automatic English</h3>
      <label>
        <Icon name="file" />
        <span><b>Add a PDF</b><span className="soft">Tashkil and word meanings are added for you</span></span>
        <input type="file" accept=".pdf,application/pdf" onChange={pick((file) => bring({ file }))} />
      </label>
      <button onClick={() => bring({ photos: true })}>
        <Icon name="camera" />
        <span><b>Photograph pages</b><span className="soft">From a printed book</span></span>
      </button>
      <button onClick={() => bring({})}>
        <Icon name="paste" />
        <span><b>Paste a text</b><span className="soft">Any Arabic you copied</span></span>
      </button>
    </div>
  );
}
