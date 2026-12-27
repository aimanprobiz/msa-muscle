import { useState } from "react";
import { bare } from "./prep/arabic";
import { inDays, Sentence } from "./Review";
import { backupOf, parseBackup, restore, setGone, useWords, type Saved } from "./saved";
import { WordDetails } from "./WordCard";

export function Words({ day }: { day: number }) {
  const words = useWords();
  const [find, setFind] = useState("");
  const [open, setOpen] = useState<string>();
  const [removed, setRemoved] = useState<string[]>([]); // these stay in the list for now, so that you can undo
  const [note, setNote] = useState<{ text: string; bad?: boolean }>();

  const kept = words.filter((w) => !w.gone);
  const ar = bare(find.trim());
  const en = find.trim().toLowerCase();
  const list = words
    .filter((w) => !w.gone || removed.includes(w.id))
    .filter((w) => !en || (ar && (w.token[1].includes(ar) || bare(w.token[2]).includes(ar) || w.entry?.root?.join("") === ar.replaceAll(" ", ""))) || w.entry?.gloss?.toLowerCase().includes(en));

  const change = (w: Saved, gone: boolean) => {
    setNote(undefined);
    setGone(w, gone).then(
      () => setRemoved((r) => (gone ? [...r, w.id] : r.filter((id) => id !== w.id))),
      () => setNote({ text: "The change couldn't be saved on this device. Try again.", bad: true }),
    );
  };

  function backup() {
    const url = URL.createObjectURL(new Blob([backupOf(words)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `msa-muscle-words-${new Date().toLocaleDateString("en-CA")}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  async function bring(file: File) {
    try {
      const n = await restore(parseBackup(await file.text()));
      setNote({ text: n ? `${n} ${n === 1 ? "word" : "words"} restored.` : "All the words in this backup are already here." });
    } catch (e) {
      setNote({ text: e instanceof Error ? e.message : "The words couldn't be saved on this device.", bad: true });
    }
  }

  return (
    <main className="screen">
      <h1>Your words</h1>
      {!list.length && !find && <p className="lead">Words you save while reading are listed here. Tap a word in a book, then tap Save.</p>}
      {(kept.length > 5 || find) && <input className="find" type="search" dir="auto" placeholder="Search in Arabic or English" aria-label="Search your words" value={find} onChange={(e) => setFind(e.target.value)} />}
      {find && !list.length && <p className="lead">No saved word matches this.</p>}
      <ul className="list words">
        {list.map((w) => w.gone ? (
          <li key={w.id}>
            <span className="soft">Removed <bdi lang="ar" className="ar">{w.token[2]}</bdi></span>
            <button className="quiet" onClick={() => change(w, false)}>Undo</button>
          </li>
        ) : (
          <li key={w.id} className={open === w.id ? "opened" : undefined}>
            <button className="open" aria-expanded={open === w.id} onClick={() => setOpen(open === w.id ? undefined : w.id)}>
              <span lang="ar" dir="rtl" className="ar">{w.token[2]}</span>
              <span>{w.entry?.gloss ?? "No meaning found"}</span>
              <span className="soft when">{w.due <= day ? "Ready to review" : `Back ${inDays(w.due - day)}`}</span>
            </button>
            {open === w.id && (
              <div className="answer">
                <WordDetails token={w.token} entry={w.entry} here={false} />
                <Sentence tokens={w.sentence} hit={w.hit} tashkil />
                <p className="soft from">From <bdi>{w.book}</bdi></p>
                <button className="line" onClick={() => change(w, true)}>Remove this word</button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <section>
        <h2>Backup</h2>
        <p className="lead">Your words are kept only on this device. Save a backup file to keep them safe or move them to another device.</p>
        <div className="adds">
          <button className="line" disabled={!kept.length} onClick={backup}>Save a backup</button>
          <label className="add line">
            Restore a backup
            <input type="file" accept=".json,application/json" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void bring(f); }} />
          </label>
        </div>
        {note && <p role={note.bad ? "alert" : "status"} className={note.bad ? "error" : undefined}>{note.text}</p>}
      </section>
    </main>
  );
}
