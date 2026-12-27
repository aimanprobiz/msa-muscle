import type { Entry, Token } from "./book";
import { buildSteps, formOf, kindOf, roleOf, rootClass } from "./grammar";

export function WordCard({ token, entry, close }: { token: Token; entry?: Entry; close: () => void }) {
  const [, , word, , extra] = token;
  const kind = entry && kindOf(entry);
  const form = entry && formOf(entry);
  const type = rootClass(entry?.root);
  const role = roleOf(extra?.r);
  const steps = entry ? buildSteps(entry, word) : [];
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
        <ol className="steps" aria-label="From the root to this word">
          {steps.map((s, i) => (
            <li key={i}>
              <span lang="ar" dir="rtl" className="ar">{s.ar}</span>
              <span>{s.note}</span>
            </li>
          ))}
        </ol>
      )}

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
