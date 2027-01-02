import { useState } from "react";
import { bare } from "./prep/arabic";
import { inDays, levelName, Sentence } from "./Review";
import { meaningOf } from "./meaning";
import { levelOf, setAllGone, useWords, type Level, type Saved } from "./saved";
import type { Settings } from "./store";
import { Choice, Icon } from "./ui";
import { WordDetails } from "./WordCard";

export function Words({ day, settings, change: set }: { day: number; settings: Settings; change: (patch: Partial<Settings>) => void }) {
  const words = useWords();
  const [find, setFind] = useState("");
  const [open, setOpen] = useState<string>();
  const [deleted, setDeleted] = useState<string[]>([]); // the last ones deleted, so that you can undo
  const [picked, setPicked] = useState<string[]>(); // set while you choose several words
  const [note, setNote] = useState<string>();
  const [level, setLevel] = useState<Level | "all">("all");

  const kept = words.filter((w) => !w.gone);
  const ar = bare(find.trim());
  const en = find.trim().toLowerCase();
  const list = kept
    .filter((w) => level === "all" || levelOf(w) === level)
    .filter((w) => !en || (ar && (w.token[1].includes(ar) || bare(w.token[2]).includes(ar) || w.entry?.root?.join("") === ar.replaceAll(" ", ""))) || w.entry?.gloss?.toLowerCase().includes(en) || meaningOf(w.entry)?.text.toLowerCase().includes(en));

  const chosen = picked ? list.filter((w) => picked.includes(w.id)) : [];

  function change(some: Saved[], gone: boolean) {
    setNote(undefined);
    setAllGone(some, gone).then(
      () => {
        setDeleted(gone ? some.map((w) => w.id) : []);
        setPicked(undefined);
      },
      () => setNote("The change couldn't be saved on this device. Try again."),
    );
  }
  const undo = words.filter((w) => w.gone && deleted.includes(w.id));

  return (
    <main className="screen">
      <div className="head">
        <h1>Your words</h1>
        {kept.length > 1 && <button className="soft-button" onClick={() => setPicked(picked ? undefined : [])}>{picked ? "Cancel" : "Select"}</button>}
      </div>
      {!kept.length && (
        <section className="panel empty">
          <Icon name="words" />
          <p>No words yet.</p>
          <p className="soft">Words you save while reading are listed here. Tap a word in a book, then tap Save.</p>
          <a className="main" href="#/">Go to your book</a>
        </section>
      )}
      {note && <p role="alert" className="error">{note}</p>}
      {(kept.length > 5 || (find && kept.length > 0)) && <div className="search"><Icon name="search" /><input className="find" type="search" dir="auto" placeholder="Search in Arabic or English" aria-label="Search your words" value={find} onChange={(e) => setFind(e.target.value)} /></div>}
      {kept.length > 0 && <Choice name="level" legend="Show" hideLegend options={[["all", "All"], ["new", "New"], ["learning", "Learning"], ["known", "Known"]]} value={level} set={setLevel} />}
      {kept.length > 0 && !list.length && <p className="lead">{find ? "No saved word matches this." : "No words here yet."}</p>}
      {list.length > 0 && <ul className="words">
        {list.map((w) => {
          // a new word that is ready is the usual case, and needs no words
          const state = [levelOf(w) !== "new" && levelName(levelOf(w)), w.due > day && `Back ${inDays(w.due - day)}`].filter(Boolean).join(" · ");
          const facts = (
            <>
              <span>{meaningOf(w.entry)?.text ?? "No meaning found"}</span>
              <span lang="ar" dir="rtl" className="ar">{w.token[2]}</span>
              {state && <span className="soft when">{levelOf(w) !== "new" && <i className={`dot ${levelOf(w)}`} aria-hidden="true" />}{state}</span>}
            </>
          );
          return picked ? (
            <li key={w.id}>
              <label className="pick">
                <input type="checkbox" checked={picked.includes(w.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, w.id] : picked.filter((id) => id !== w.id))} />
                <span className="open">{facts}</span>
              </label>
            </li>
          ) : (
            <li key={w.id}>
              <button className="open" aria-expanded={open === w.id} onClick={() => setOpen(open === w.id ? undefined : w.id)}>{facts}</button>
              {open === w.id && (
                <div className="answer">
                  <WordDetails token={w.token} sentence={w.sentence} entry={w.entry} here={false} settings={settings} change={set} />
                  <Sentence tokens={w.sentence} hit={w.hit} tashkil />
                  <p className="soft from">From <bdi>{w.book}</bdi></p>
                  <button className="line danger bin" onClick={() => change([w], true)}><Icon name="trash" />Delete word</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>}
      {picked && list.length > 0 ? (
        <div className="bar">
          <button className="line" onClick={() => setPicked(chosen.length === list.length ? [] : list.map((w) => w.id))}>{chosen.length === list.length ? "Clear" : "Select all"}</button>
          <button className="line danger" disabled={!chosen.length} onClick={() => change(chosen, true)}><Icon name="trash" />{chosen.length ? `Delete ${chosen.length} ${chosen.length === 1 ? "word" : "words"}` : "Delete"}</button>
        </div>
      ) : undo.length > 0 && (
        <div className="bar">
          <span role="status">{undo.length === 1 ? <>Deleted <bdi lang="ar" className="ar">{undo[0].token[2]}</bdi></> : `${undo.length} words deleted`}</span>
          <button className="soft-button" autoFocus onClick={() => change(undo, false)}>Undo</button>
        </div>
      )}
    </main>
  );
}
