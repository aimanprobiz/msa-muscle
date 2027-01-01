import { useState } from "react";
import { share, withParts, without, type Edits, type Part } from "./edits";
import { loadEdits, saveEdits } from "./store";
import { Icon, Sheet } from "./ui";

/** The English of a page as it was when you began to edit it. The page itself can change meanwhile, when a keyboard opens. */
export interface Editing {
  parts: { part: Part; arabic: string; shown?: string }[];
  /** some of it is yours already */
  yours: boolean;
}

/** What you typed and didn't save, in case the box was closed by accident. */
const drafts = new Map<string, string>();

export function CopyArabic({ arabic }: { arabic: string }) {
  const [copied, setCopied] = useState<boolean>();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(arabic);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return <button className="copy" onClick={copy}><Icon name="paste" /><span aria-live="polite">{copied ? "Copied" : copied === false ? "Couldn't copy" : "Copy this page's Arabic"}</span></button>;
}

interface Props {
  book: string;
  texts: Parameters<typeof without>[1];
  now: Editing;
  done: (edits?: Edits) => void;
}

/** Lets you change a page's English, or paste a better translation over it. */
export function EditEnglish({ book, texts, now, done }: Props) {
  const arabic = now.parts.map((p) => p.arabic).join("\n\n");
  const name = `${book} ${JSON.stringify(now.parts.map((p) => p.part))}`;
  const before = now.parts.flatMap((p) => p.shown ?? []).join("\n\n");
  const [text, setText] = useState(drafts.get(name) ?? before);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const type = (to: string) => {
    setText(to);
    drafts.set(name, to);
  };

  async function finish(change: (old: Edits) => Edits) {
    setBusy(true);
    setFailed(false);
    try {
      const next = change(await loadEdits(book));
      await saveEdits(book, next);
      drafts.delete(name);
      done(next);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }
  function save() {
    const texted = share(text, now.parts.map((p) => ({ heading: "heading" in p.part, size: p.arabic.length })));
    // what you left alone stays rough English, and keeps its warning
    const changed = now.parts.flatMap(({ part, shown }, i) => (texted[i] === undefined || texted[i] === shown ? [] : [{ part, text: texted[i] }]));
    return finish((old) => withParts(old, texts, changed, Date.now()));
  }
  const undo = () => finish((old) => without(old, texts, now.parts.flatMap((p) => ("heading" in p.part ? [] : [p.part])), now.parts.flatMap((p) => ("heading" in p.part ? [p.part.heading] : []))));

  return (
    <Sheet open title="Edit the English" close={() => done()}>
      <p className="soft small">Change it, or paste a better translation of this page over it. Keep an empty line between paragraphs.</p>
      <CopyArabic arabic={arabic} />
      <textarea className="own" lang="en" aria-label="English of this page" placeholder="Paste or type the English here" value={text} onChange={(e) => type(e.target.value)} />
      {failed && <p role="alert" className="error">Your English couldn't be saved on this device. It may be out of space.</p>}
      <button className="main wide" disabled={busy || !text.trim() || text === before} onClick={() => void save()}>Save</button>
      {now.yours && <button className="line wide" disabled={busy} onClick={() => void undo()}>Go back to the rough English</button>}
    </Sheet>
  );
}
