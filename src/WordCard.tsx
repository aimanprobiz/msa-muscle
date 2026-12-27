import { useState } from "react";
import type { Entry, Token } from "./book";
import { formOf, kindOf, noStepsReason, paintStep, roleOf, rootClass } from "./grammar";
import { useRootMeaning } from "./roots";
import { keep, newWord, setGone, useWords, wordId } from "./saved";

/** Set the Arabic inside an English note in the Arabic font. */
const withArabic = (note: string) =>
  note.split(/([\u0621-\u0670]+(?: [\u0621-\u0670]+)*)/).map((t, i) => (i % 2 ? <bdi key={i} lang="ar" className="ar">{t}</bdi> : t));

/** Everything the app knows about a word, below the word itself. */
export function WordDetails({ token, entry, here = true }: { token: Token; entry?: Entry; /** shown in its text, so the role counts */ here?: boolean }) {
  const extra = token[4];
  const kind = entry && kindOf(entry);
  const form = entry && formOf(entry);
  const type = rootClass(entry?.root);
  const role = here ? roleOf(extra?.r) : undefined;
  const steps = entry?.steps ?? [];
  const reason = entry && noStepsReason(entry);
  const attached = [...(entry?.before ?? []), ...(entry?.after ?? [])];
  const meaning = useRootMeaning(entry?.root);
  const root = meaning && <><b className="means">{meaning.text}</b>{meaning.basic && " (its basic verb)"}</>;
  const see = [...new Set([type?.see, form?.see, kind?.see].filter(Boolean))];

  return (
    <>
      {entry?.gloss ? <p className="gloss">{entry.gloss}</p> : <p className="gloss none">The free dictionary doesn't have this word.</p>}
      {extra?.u && <p className="doubt">The tools weren't sure about this word, so check it before you learn it.</p>}
      {!extra?.u && extra?.n && <p className="doubt">The last vowel is uncertain.</p>}

      {steps.length > 0 && (
        <section>
          <h2>From root to word</h2>
          <ol className="steps">
            {steps.map((step, i) => (
              <li key={i}>
                <span lang="ar" dir="rtl" className="ar">
                  {i === 0 ? <b className="root">{step[0]}</b> : paintStep(step).map(([t, paint], j) => <span key={j} className={paint}>{t}</span>)}
                </span>
                <span>{i === 0 && root ? <>{root}<small>{step[1]}</small></> : withArabic(step[1])}</span>
              </li>
            ))}
          </ol>
          <p className="key"><span className="root">Root letters</span>{steps.some((s) => s[3].length) && <span className="changed">Changed root letter</span>}<span>Added letters</span></p>
        </section>
      )}
      {reason && <p className="fixed">{reason}</p>}

      <dl>
        {!steps.length && !!entry?.root?.length && (<><dt>Root</dt><dd><bdi lang="ar" className="ar">{entry.root.join(" ")}</bdi> {root}</dd></>)}
        {kind && (<><dt>Type</dt><dd><bdi lang="ar" className="ar">{kind.ar}</bdi> {kind.en}</dd></>)}
        {form && (<><dt>Form</dt><dd>{form.label}</dd></>)}
        {type && (<><dt>Root type</dt><dd><bdi lang="ar" className="ar">{type.ar}</bdi> {type.en}</dd></>)}
        {role && (<><dt>Role here</dt><dd><bdi lang="ar" className="ar">{role[0]}</bdi> {role[1]} <em>(worked out by a rule)</em></dd></>)}
        {attached.length > 0 && (
          <><dt>Attached</dt><dd>{attached.map(([t, m], i) => <span key={i} className="piece"><bdi lang="ar" className="ar">{t}</bdi> {m}</span>)}</dd></>
        )}
        {see.length > 0 && (<><dt>In Bayyinah</dt><dd>{see.join("; ")}</dd></>)}
      </dl>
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
}

export function WordCard({ tokens, at, entry, book, place: { side, ...place }, close }: Props) {
  const token = tokens[at];
  const saved = useWords().find((w) => w.id === wordId(token, entry));
  const [failed, setFailed] = useState(false);
  const on = !!saved && !saved.gone;

  function toggle() {
    setFailed(false);
    (saved ? setGone(saved, on) : keep(newWord(tokens, at, entry, book))).catch(() => setFailed(true));
  }

  return (
    <aside className={`card ${side}`} style={place} aria-label="Word details">
      <div className="top">
        <strong lang="ar" dir="rtl" className="ar">{token[2]}</strong>
        <div>
          <button className={on ? "save on" : "save"} aria-pressed={on} onClick={toggle}>{on ? "Saved" : "Save"}</button>
          <button className="quiet" onClick={close}>Close</button>
        </div>
      </div>
      {failed && <p role="alert" className="error">The word couldn't be saved on this device. It may be out of space.</p>}
      {on && saved.token[2] !== token[2] && <p className="fixed">Saved as <bdi lang="ar" className="ar">{saved.token[2]}</bdi></p>}
      <WordDetails token={token} entry={entry} />
    </aside>
  );
}
