import type { Entry, Token } from "./book";
import { formOf, kindOf, noStepsReason, paintStep, roleOf, rootClass } from "./grammar";

/** Set the Arabic inside an English note in the Arabic font. */
const withArabic = (note: string) =>
  note.split(/([\u0621-\u0670]+(?: [\u0621-\u0670]+)*)/).map((t, i) => (i % 2 ? <bdi key={i} lang="ar" className="ar">{t}</bdi> : t));

export function WordCard({ token, entry, close }: { token: Token; entry?: Entry; close: () => void }) {
  const [, , word, , extra] = token;
  const kind = entry && kindOf(entry);
  const form = entry && formOf(entry);
  const type = rootClass(entry?.root);
  const role = roleOf(extra?.r);
  const steps = entry?.steps ?? [];
  const reason = entry && noStepsReason(entry);
  const attached = [...(entry?.before ?? []), ...(entry?.after ?? [])];
  const see = [...new Set([type?.see, form?.see, kind?.see].filter(Boolean))];

  return (
    <aside className="card" aria-label="Word details" aria-live="polite">
      <div className="top">
        <strong lang="ar" dir="rtl" className="ar">{word}</strong>
        <button className="quiet" onClick={close}>Close</button>
      </div>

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
                <span>{withArabic(step[1])}</span>
              </li>
            ))}
          </ol>
          <p className="key"><span className="root">Root letters</span>{steps.some((s) => s[3].length) && <span className="changed">Changed root letter</span>}<span>Added letters</span></p>
        </section>
      )}
      {reason && <p className="fixed">{reason}</p>}

      <dl>
        {kind && (<><dt>Type</dt><dd><bdi lang="ar" className="ar">{kind.ar}</bdi> {kind.en}</dd></>)}
        {form && (<><dt>Form</dt><dd>{form.label}</dd></>)}
        {type && (<><dt>Root type</dt><dd><bdi lang="ar" className="ar">{type.ar}</bdi> {type.en}</dd></>)}
        {role && (<><dt>Role here</dt><dd><bdi lang="ar" className="ar">{role[0]}</bdi> {role[1]} <em>(worked out by a rule)</em></dd></>)}
        {attached.length > 0 && (
          <><dt>Attached</dt><dd>{attached.map(([t, m], i) => <span key={i} className="piece"><bdi lang="ar" className="ar">{t}</bdi> {m}</span>)}</dd></>
        )}
        {see.length > 0 && (<><dt>In Bayyinah</dt><dd>{see.join("; ")}</dd></>)}
      </dl>
    </aside>
  );
}
