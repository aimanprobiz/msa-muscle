import { useState } from "react";
import { bare } from "./prep/arabic";
import { inDays, levelName, Sentence } from "./Review";
import { meaningOf } from "./meaning";
import { levelOf, setGone, useWords, type Level, type Saved } from "./saved";
import type { Settings } from "./store";
import { Choice, Icon } from "./ui";
import { WordDetails } from "./WordCard";

export function Words({ day, settings, change: set }: { day: number; settings: Settings; change: (patch: Partial<Settings>) => void }) {
  const words = useWords();
  const [find, setFind] = useState("");
  const [open, setOpen] = useState<string>();
  const [removed, setRemoved] = useState<string[]>([]); // these stay in the list for now, so that you can undo
  const [note, setNote] = useState<string>();
  const [level, setLevel] = useState<Level | "all">("all");

  const kept = words.filter((w) => !w.gone);
  const ar = bare(find.trim());
  const en = find.trim().toLowerCase();
  const list = words
    .filter((w) => !w.gone || removed.includes(w.id))
    .filter((w) => level === "all" || levelOf(w) === level)
    .filter((w) => !en || (ar && (w.token[1].includes(ar) || bare(w.token[2]).includes(ar) || w.entry?.root?.join("") === ar.replaceAll(" ", ""))) || w.entry?.gloss?.toLowerCase().includes(en) || meaningOf(w.entry)?.text.toLowerCase().includes(en));

  const change = (w: Saved, gone: boolean) => {
    setNote(undefined);
    setGone(w, gone).then(
      () => setRemoved((r) => (gone ? [...r, w.id] : r.filter((id) => id !== w.id))),
      () => setNote("The change couldn't be saved on this device. Try again."),
    );
  };

  return (
    <main className="screen">
      <h1>Your words</h1>
      {!kept.length && !list.length && !find && (
        <section className="panel empty">
          <Icon name="words" />
          <p>No words yet.</p>
          <p className="soft">Words you save while reading are listed here. Tap a word in a book, then tap Save.</p>
          <a className="main" href="#/">Go to your book</a>
        </section>
      )}
      {note && <p role="alert" className="error">{note}</p>}
      {(kept.length > 5 || find) && <div className="search"><Icon name="search" /><input className="find" type="search" dir="auto" placeholder="Search in Arabic or English" aria-label="Search your words" value={find} onChange={(e) => setFind(e.target.value)} /></div>}
      {kept.length > 0 && <Choice name="level" legend="Show" hideLegend options={[["all", "All"], ["new", "New"], ["learning", "Learning"], ["known", "Known"]]} value={level} set={setLevel} />}
      {kept.length > 0 && !list.length && <p className="lead">{find ? "No saved word matches this." : "No words here yet."}</p>}
      {list.length > 0 && <ul className="words">
        {list.map((w) => w.gone ? (
          <li key={w.id}>
            <span className="soft">Removed <bdi lang="ar" className="ar">{w.token[2]}</bdi></span>
            <button className="quiet" onClick={() => change(w, false)}>Undo</button>
          </li>
        ) : (
          <li key={w.id} className={open === w.id ? "opened" : undefined}>
            <button className="open" aria-expanded={open === w.id} onClick={() => setOpen(open === w.id ? undefined : w.id)}>
              <span>{meaningOf(w.entry)?.text ?? "No meaning found"}</span>
              <span lang="ar" dir="rtl" className="ar">{w.token[2]}</span>
              <span className="soft when"><i className={`dot ${levelOf(w)}`} aria-hidden="true" />{levelName(levelOf(w))} · {w.due <= day ? "Ready to review" : `Back ${inDays(w.due - day)}`}</span>
            </button>
            {open === w.id && (
              <div className="answer">
                <WordDetails token={w.token} entry={w.entry} here={false} settings={settings} change={set} />
                <Sentence tokens={w.sentence} hit={w.hit} tashkil />
                <p className="soft from">From <bdi>{w.book}</bdi></p>
                <button className="line danger" onClick={() => change(w, true)}><Icon name="trash" />Remove this word</button>
              </div>
            )}
          </li>
        ))}
      </ul>}
    </main>
  );
}
