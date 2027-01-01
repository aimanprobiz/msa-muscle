import { useState } from "react";
import type { Entry, Token } from "./book";
import { formOf, kindOf, noStepsReason, paintStep, roleOf, rootClass } from "./grammar";
import { meaningOf } from "./meaning";
import { useRootMeaning } from "./roots";
import { Correct } from "./Correct";
import type { Fixes } from "./fixes";
import { loadFixes, type Settings } from "./store";
import { Icon } from "./ui";
import { Listen } from "./Listen";
import { keep, newWord, sentenceAt, setGone, useWords, wordId } from "./saved";

/** Set the Arabic inside an English note in the Arabic font. */
const withArabic = (note: string) =>
  note.split(/([\u0621-\u0670]+(?: [\u0621-\u0670]+)*)/).map((t, i) => (i % 2 ? <bdi key={i} lang="ar" className="ar">{t}</bdi> : t));

interface Details {
  token: Token;
  /** the words around it, to listen to */
  sentence: Token[];
  entry?: Entry;
  /** one more button beside the ones to listen */
  tool?: React.ReactNode;
  /** shown in its text, so the role counts */
  here?: boolean;
  settings: Settings;
  change: (patch: Partial<Settings>) => void;
}

/** The meaning and the root of a word. How it is built opens below, and stays open for the next words until you close it. */
export function WordDetails({ token, sentence, entry, here = true, tool, settings, change }: Details) {
  const extra = token[4];
  const kind = entry && kindOf(entry);
  const form = entry && formOf(entry);
  const type = rootClass(entry?.root);
  const role = here ? roleOf(extra?.r) : undefined;
  const steps = entry?.steps ?? [];
  const reason = entry && noStepsReason(entry);
  const attached = [...(entry?.before ?? []), ...(entry?.after ?? [])];
  const says = meaningOf(entry);
  const meaning = useRootMeaning(entry?.root);
  const see = [...new Set([type?.see, form?.see, kind?.see].filter(Boolean))];
  const more = !!(steps.length || reason || form || type || role || attached.length || see.length);

  return (
    <>
      {says ? <><p className="gloss">{says.text}</p>{says.basic && <p className="basic">Basic meaning: {says.basic}</p>}</> : <p className="gloss none">The free dictionary doesn't have this word.</p>}
      <Listen token={token} sentence={sentence}>{tool}</Listen>
      {extra?.u && <p className="doubt">The tools weren't sure about this word, so check it before you learn it.</p>}
      {!extra?.u && extra?.n && <p className="doubt">The last vowel is uncertain.</p>}

      {(!!entry?.root?.length || kind || form) && (
        <div className="facts">
          {!!entry?.root?.length && (
            <p className="rooted">
              <small>{meaning?.basic ? "Root, by its basic verb" : "Root"}</small>
              <bdi lang="ar" className="ar">{entry.root.join(" ")}</bdi>
              {meaning && <span className="means">{meaning.text}</span>}
            </p>
          )}
          {(kind || form) && (
            <p>
              <small>Type</small>
              {kind && <bdi lang="ar" className="ar">{kind.ar}</bdi>}
              <span>{[kind?.en, form?.label.split(" (")[0]].filter(Boolean).join(", ")}</span>
            </p>
          )}
        </div>
      )}

      {more && (
        <button className="deeper" aria-expanded={settings.deep} onClick={() => change({ deep: !settings.deep })}>
          {steps.length ? "From root to word, and grammar" : "Grammar"}
          <Icon name="down" />
        </button>
      )}
      {more && settings.deep && (
        <div className="deep">
          {steps.length > 0 && (
            <>
              <ol className="steps">
                {steps.map((step, i) => (
                  <li key={i}>
                    <span lang="ar" dir="rtl" className="ar">
                      {i === 0 ? <b className="root">{step[0]}</b> : paintStep(step).map(([t, paint], j) => <span key={j} className={paint}>{t}</span>)}
                    </span>
                    <span>{withArabic(step[1])}</span>
                  </li>
                ))}
              </ol>
              <p className="key"><span className="root">Root letters</span>{steps.some((s) => s[3].length) && <span className="changed">Changed root letter</span>}<span>Added letters</span></p>
            </>
          )}
          {reason && <p className="fixed">{reason}</p>}
          <dl>
            {form && (<><dt>Form</dt><dd>{withArabic(form.label)}</dd></>)}
            {type && (<><dt>Root type</dt><dd><bdi lang="ar" className="ar">{type.ar}</bdi> {type.en}</dd></>)}
            {role && (<><dt>Role here</dt><dd><bdi lang="ar" className="ar">{role[0]}</bdi> {role[1]} <em>(worked out by a rule)</em></dd></>)}
            {attached.length > 0 && (
              <><dt>Attached</dt><dd>{attached.map(([t, m], i) => <span key={i} className="piece"><bdi lang="ar" className="ar">{t}</bdi> {m}</span>)}</dd></>
            )}
            {see.length > 0 && (<><dt>In Bayyinah</dt><dd>{see.join("; ")}</dd></>)}
          </dl>
        </div>
      )}
    </>
  );
}

interface Props {
  /** the paragraph, and the word's place in it */
  tokens: Token[];
  at: number;
  entry?: Entry;
  book: string;
  /** where there is room for it */
  place: React.CSSProperties & { side: string };
  close: () => void;
  /** go to the next word of the text, or back */
  step: (way: 1 | -1) => void;
  settings: Settings;
  change: (patch: Partial<Settings>) => void;
  /** "chapter,paragraph,word" */
  spot: string;
  bookId: string;
  /** keeps your corrections of this book */
  correct: (next: Fixes) => Promise<void>;
}

export function WordCard({ tokens, at, entry, book, place: { side, ...place }, close, step, settings, change, spot, bookId, correct }: Props) {
  const token = tokens[at];
  const saved = useWords().find((w) => w.id === wordId(token, entry));
  const [failed, setFailed] = useState(false);
  const on = !!saved && !saved.gone;
  const [fixes, setFixes] = useState<Fixes>(); // set while you correct the word

  function toggle() {
    setFailed(false);
    (saved ? setGone(saved, on) : keep(newWord(tokens, at, entry, book))).catch(() => setFailed(true));
  }

  return (
    <aside className={`card ${side}`} style={place} aria-label="Word details">
      <div className="top">
        <button className="icon-only" aria-label="Close" onClick={close}><Icon name="close" /></button>
        <strong lang="ar" dir="rtl" className="ar">{token[2]}</strong>
      </div>
      {failed && <p role="alert" className="error">The word couldn't be saved on this device. It may be out of space.</p>}
      {on && saved.token[2] !== token[2] && <p className="fixed">Saved as <bdi lang="ar" className="ar">{saved.token[2]}</bdi></p>}
      <WordDetails token={token} sentence={sentenceAt(tokens, at).sentence} entry={entry} settings={settings} change={change} tool={(
        <button aria-label={token[4]?.fix ? "Corrected by you" : "Correct this word"} onClick={() => void loadFixes(bookId).then(setFixes, () => setFailed(true))}><Icon name="pen" />{token[4]?.fix ? "Corrected" : "Correct"}</button>
      )} />
      {fixes && (
        // Escape closes only the sheet, and arrows don't turn the page
        <div onKeyDown={(e) => e.stopPropagation()}>
          <Correct tokens={tokens} at={at} place={spot} entry={entry} book={book} saved={saved} fixes={fixes} change={correct} close={() => setFixes(undefined)} />
        </div>
      )}
      <div className="acts">
        <span>
          <button className="icon-only" aria-label="Next word" onClick={() => step(1)}><Icon name="back" /></button>
          <button className="icon-only" aria-label="Previous word" onClick={() => step(-1)}><Icon name="ahead" /></button>
        </span>
        <button className={on ? "save on" : "save"} aria-pressed={on} onClick={toggle}><Icon name="words" filled={on} />{on ? "Saved" : "Save"}</button>
      </div>
    </aside>
  );
}
