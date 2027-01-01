import { useState } from "react";
import type { Entry, Token } from "./book";
import { cut, everywhere, SHADDA, VOWELS, vowelOf, withShadda, withVowel, type Fix, type Fixes } from "./fixes";
import { explainWord } from "./prep/desk";
import { keep, newWord, setGone, type Saved } from "./saved";
import { Sheet, Switch } from "./ui";

interface Props {
  tokens: Token[];
  at: number;
  /** "chapter,paragraph,word" */
  place: string;
  entry?: Entry;
  book: string;
  /** the word among your saved words */
  saved?: Saved;
  fixes: Fixes;
  /** keeps the corrections and shows the page again */
  change: (next: Fixes) => Promise<void>;
  close: () => void;
}

/** Corrects the tashkil or the meaning of a word. You tap a letter and then its vowel, so no Arabic keyboard is needed. */
export function Correct({ at, place, book, change, close, ...now }: Props) {
  // the page changes under the sheet while it saves, so it goes on with what it was opened for
  const [{ tokens, entry, saved, fixes }] = useState(now);
  const token = tokens[at];
  const old = token[4]?.fix;
  const was = old ? fixes[old].was : token[2];
  const [letters, setLetters] = useState(() => cut(token[2]));
  const [open, setOpen] = useState(() => letters.length - 1); // most wrong vowels are at the end
  const [gloss, setGloss] = useState(entry?.gloss ?? "");
  const [all, setAll] = useState(!!old?.startsWith("="));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const same = letters.join("") === cut(token[2]).join("");
  const word = same ? token[2] : letters.join("");
  const mine = gloss.trim();
  const newGloss = mine !== (entry?.gloss ?? "");
  const moved = !!old && all !== old.startsWith("=");
  const set = (letter: string) => setLetters(letters.map((l, i) => (i === open ? letter : l)));

  async function finish(next: Fixes, shown?: { token: Token; entry?: Entry }) {
    await change(next);
    // the copy among your saved words follows, with its review days
    if (!saved || saved.gone || !shown) return close();
    const copy = { ...newWord(tokens.map((t, i) => (i === at ? shown.token : t)), at, shown.entry, book), added: saved.added, due: saved.due, interval: saved.interval, ease: saved.ease, log: saved.log };
    await keep(copy);
    if (copy.id !== saved.id) await setGone(saved, true);
    close();
  }

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setFailed(false);
    await work().catch(() => {
      setFailed(true);
      setBusy(false);
    });
  }

  const store = () => run(async () => {
    const before = old ? fixes[old] : undefined;
    let found = before?.entry;
    if (!same) {
      // without the dictionary, or when it has no such reading, what the card said stays
      const got = await explainWord(word).catch(() => undefined);
      if (got?.entry && !got.doubt) found = got.entry;
    }
    const keepsGloss = !newGloss ? before?.gloss : undefined;
    const fix: Fix = { was, word, at: Date.now() };
    if (found) fix.entry = found;
    if (newGloss && mine) fix.gloss = mine;
    else if (keepsGloss) fix.gloss = keepsGloss;
    const next = { ...fixes };
    if (old) delete next[old];
    next[all ? everywhere(was) : place] = fix;
    const base = found ?? entry;
    await finish(next, { token: ["", token[1], word, -1], entry: fix.gloss ? { ...base, gloss: fix.gloss, own: true } : base });
  });

  const undo = () => run(async () => {
    const next = { ...fixes };
    delete next[old!];
    await finish(next);
  });

  return (
    <Sheet open close={close} title="Correct this word">
      <p className="ar whole" lang="ar" dir="rtl">{word}</p>
      <div className="letters" role="radiogroup" aria-label="Letter" dir="rtl" lang="ar">
        {letters.map((l, i) => <button key={i} className="ar" role="radio" aria-checked={i === open} onClick={() => setOpen(i)}>{l}</button>)}
      </div>
      <div className="vowels" role="group" aria-label="Vowel of this letter">
        {VOWELS.map(([v, name]) => <button key={v} aria-pressed={vowelOf(letters[open]) === v} onClick={() => set(withVowel(letters[open], v))}><span className="ar" lang="ar" aria-hidden="true">ـ{v}</span>{name}</button>)}
        <button aria-pressed={!vowelOf(letters[open])} onClick={() => set(withVowel(letters[open], ""))}><span className="ar" aria-hidden="true">ـ</span>None</button>
        <button aria-pressed={letters[open].includes(SHADDA)} onClick={() => set(withShadda(letters[open], !letters[open].includes(SHADDA)))}><span className="ar" lang="ar" aria-hidden="true">ـ{SHADDA}</span>Shadda</button>
      </div>
      <label className="field">Meaning<input type="text" value={gloss} maxLength={200} onChange={(e) => setGloss(e.target.value)} /></label>
      {!same && !newGloss && !(old && fixes[old].gloss) && <p className="soft small">The meaning and grammar are looked up again for the new tashkil.</p>}
      <Switch label="Everywhere in this book" on={all} set={setAll} />
      {failed && <p role="alert" className="error">The correction couldn't be saved on this device. It may be out of space.</p>}
      <button className="main wide" disabled={busy || (same && !newGloss && !moved)} onClick={() => void store()}>{busy ? "One moment…" : "Save the correction"}</button>
      {old && <button className="line wide" disabled={busy} onClick={() => void undo()}>Go back to what the book says</button>}
    </Sheet>
  );
}
