import { useCallback, useEffect, useState } from "react";
import { onSynced, startAccount } from "./account";
import type { Book } from "./book";
import { Home } from "./Home";
import { Import } from "./Import";
import { prepareBook } from "./prep/desk";
import { Reader } from "./Reader";
import { Review } from "./Review";
import { dueWords, loadWords, today, useWords } from "./saved";
import { SettingsScreen } from "./Settings";
import { AccountButton } from "./SignIn";
import { bookOf } from "./sync";
import { clearOld, defaults, listBooks, loadSettings, saveSettings, type Settings } from "./store";
import { Icon } from "./ui";
import { Words } from "./Words";

const TABS = [["", "Home", "home"], ["review", "Review", "review"], ["words", "Words", "words"], ["settings", "Settings", "settings"]] as const;

/** The screen is in the address, so the back button of the phone or browser works. */
function useRoute(): [screen: string, id: string] {
  const read = () => decodeURIComponent(location.hash.replace(/^#\/?/, ""));
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const go = () => setRoute(read());
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, []);
  const cut = route.indexOf("/");
  return cut < 0 ? [route, ""] : [route.slice(0, cut), route.slice(cut + 1)];
}
const go = (to: string) => { location.hash = `#/${to}`; };
const swap = (to: string) => location.replace(`#/${to}`);

function useToday(): number {
  const [day, setDay] = useState(today);
  useEffect(() => {
    const look = () => setDay(today());
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, []);
  return day;
}

export function App() {
  const [books, setBooks] = useState<Book[]>();
  const [settings, setSettings] = useState<Settings>(defaults);
  const [blocked, setBlocked] = useState(false);
  const [heard, setHeard] = useState<Record<string, number>>({}); // how often sync changed a book
  const [adding, setAdding] = useState<{ file?: File; photos?: boolean }>();
  const [screen, id] = useRoute();
  const day = useToday();
  const due = dueWords(useWords(), day).length;

  useEffect(() => {
    clearOld().catch(() => {}).then(() => Promise.all([listBooks(), loadSettings(), loadWords()]))
      .then(([b, s]) => {
        setSettings(s);
        setBooks(b);
        b.forEach((x) => prepareBook(x)); // go on with chapters that were not ready last time
        startAccount();
      })
      .catch(() => {
        setBooks([]);
        setBlocked(true);
      });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === "device") delete root.dataset.theme;
    else root.dataset.theme = settings.theme;
    // the bar of the phone or browser follows the colours of the app
    for (const m of document.querySelectorAll<HTMLMetaElement>("meta[name=theme-color]")) {
      m.content = (settings.theme === "device" ? m.media.includes("dark") : settings.theme === "dark") ? "#11141b" : "#f6f7f5";
    }
  }, [settings.theme]);

  const change = useCallback((patch: Partial<Settings>) => {
    setSettings((old) => {
      const next = { ...old, ...patch };
      saveSettings(next).catch(() => {});
      return next;
    });
  }, []);

  const refresh = useCallback(async () => setBooks(await listBooks()), []);

  /** after a backup came back */
  const reload = useCallback(async () => {
    const [b, s] = await Promise.all([listBooks(), loadSettings()]);
    setSettings(s);
    setBooks(b);
    b.forEach((x) => prepareBook(x));
  }, []);

  // What another device changed shows at once. An open book is opened again at its newest place.
  useEffect(() => onSynced(async (keys) => {
    const ids = new Set([...keys].filter((k) => !k.startsWith("word:") && k !== "settings").map(bookOf));
    const [b, s] = await Promise.all([listBooks(), loadSettings(), loadWords()]);
    if (keys.has("settings")) setSettings(s);
    if (!ids.size) return;
    setBooks((old) => b.map((x) => (ids.has(x.id) ? x : (old?.find((o) => o.id === x.id) ?? x))));
    setHeard((old) => ({ ...old, ...Object.fromEntries([...ids].map((i) => [i, (old[i] ?? 0) + 1])) }));
    b.forEach((x) => ids.has(x.id) && prepareBook(x));
  }), []);

  const book = screen === "read" ? books?.find((b) => b.id === id) : undefined;
  const lost = !!books && ((screen === "read" && !book) || (screen === "add" && !adding));
  useEffect(() => {
    if (lost) swap("");
  }, [lost]);
  useEffect(() => {
    if (screen !== "read") window.scrollTo(0, 0);
  }, [screen]);

  if (!books || lost) return null;
  if (book) return <Reader key={`${book.id} ${heard[book.id] ?? 0}`} book={book} settings={settings} change={change} close={() => go("")} />;
  if (screen === "add" && adding) {
    return (
      <Import
        file={adding.file}
        photos={adding.photos}
        close={() => swap("")}
        done={async (b) => {
          await refresh();
          swap(`read/${b.id}`);
        }}
      />
    );
  }

  return (
    <div className="home">
      <nav className="tabs" aria-label="Main">
        <p className="brand" aria-hidden="true"><img src="/app-icon.svg" alt="" width="32" height="32" />MSA Muscle</p>
        {TABS.map(([to, name, icon]) => (
          <a key={to} href={`#/${to}`} aria-current={screen === to ? "page" : undefined}>
            <Icon name={icon} />
            <span>{name}</span>
            {to === "review" && due > 0 && <b><span className="sr">, </span>{due}<span className="sr"> ready</span></b>}
          </a>
        ))}
        <div className="side"><AccountButton /></div>
      </nav>
      {blocked && <p role="alert" className="error blocked">This browser won't let the app save on your device, so books and words can't be kept. Private windows often do this.</p>}
      {screen === "review" ? (
        <Review day={day} settings={settings} change={change} />
      ) : screen === "words" ? (
        <Words day={day} settings={settings} change={change} />
      ) : screen === "settings" ? (
        <SettingsScreen settings={settings} change={change} refresh={reload} />
      ) : (
        <Home books={books} due={due} refresh={refresh} open={(b) => go(`read/${b}`)} bring={(from) => { setAdding(from); go("add"); }} />
      )}
    </div>
  );
}
