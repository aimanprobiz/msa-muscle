import type { InferenceSession } from "onnxruntime-web/wasm";
import type { Entry, Extra, Part, Token } from "../book";
import { bare, STOP, tokenize } from "./arabic";
import { addTashkil, withDictionary } from "./tashkil";
import { nounFits, role, type Explained, type Words } from "./words";

const noEnding = (w: string) => w.replace(/[\u064b-\u0650\u0652]+$/, "");

/** The dictionary allows only this reading, apart from the last vowel, so there is nothing to doubt inside the word. */
function onlyReading(word: string, words: Words): boolean {
  const plain = bare(word);
  const all = words.analyze(plain).filter((a) => !a.spvar && a.pos !== "noun_prop").map((a) => withDictionary(word, a.diac));
  return all.length > 0 && all.every((w) => w && noEnding(w) === noEnding(word));
}

/** Plain paragraphs to a chapter with tashkil and every word explained. */
export async function prepare(raw: string[], words: Words, session: InferenceSession, progress?: (share: number) => void): Promise<Part> {
  const entries: Entry[] = [];
  const index = new Map<Entry, number>();
  const paras: Token[][] = [];
  for (const [n, text] of raw.entries()) {
    const toks = await addTashkil(session, tokenize(text));
    let prev: Explained | undefined;
    const para = toks.map((t, i): Token => {
      const next = toks[i + 1];
      const noun = nounFits(prev, t.pre, t.word, next?.pre ?? t.post ?? "", next && words.explain(next.word));
      let got = words.explain(t.word, noun);
      if (t.unsure && got.doubt && got.analysis) {
        // the model's vowels make no known word, so take the nearest word in the dictionary
        const near = withDictionary(t.word, got.analysis.diac);
        const again = near && words.explain(near, noun);
        if (again && !again.doubt) got = again;
      }
      const extra: Extra = {};
      const unsure = got.doubt || (t.unsure && !onlyReading(got.word, words));
      const r = role(prev, got, i > 0 && !STOP.test(t.pre));
      if (r && !unsure && !t.ending && got.entry?.kind !== "adjective") extra.r = r;
      if (unsure) extra.u = true;
      if (t.ending) extra.n = true;
      if (t.post) extra.z = t.post;
      prev = got;
      let at = -1;
      if (got.entry) {
        at = index.get(got.entry) ?? entries.push(got.entry) - 1;
        index.set(got.entry, at);
      }
      const token: Token = [t.pre, bare(t.src), got.word, at];
      if (Object.keys(extra).length) token.push(extra);
      return token;
    });
    if (para.length) paras.push(para);
    progress?.((n + 1) / raw.length);
  }
  return { raw, paras, entries };
}
