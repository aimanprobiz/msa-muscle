import * as ort from "onnxruntime-web/wasm";
import { bare, chunks, HARAKAT, letters, reading, STOP, tidy, vowelledInSource, type Letter, type RawToken } from "./arabic";

/** CATT's encoder-only model (Apache 2.0), made smaller. It gives each letter its mark and says how sure it is. */

const LETTERS = " شؤءذإأاضعحصطىظبدفغهجكلمنةقرستثوخيزآئ";
const MARKS = ["", "", "", "", "ُّ", "ٌّ", "َّ", "ًّ", "ِّ", "ٍّ", "ً", "ٍ", "ٌ", "َ", "ِ", "ْ", "ُ", "ّ"];
/** Below this the word is marked for checking. On the opening of Ar-Raheeq it catches 15 of 16 wrong words. */
const SURE = 0.9;

export interface Vowelled extends RawToken {
  word: string;
  /** an inner vowel is doubtful */
  unsure: boolean;
  /** only the last vowel is doubtful */
  ending: boolean;
}

/** `glue` is the engine's own script. Its helper threads start from that file, not from ours. */
export async function loadModel(model: Uint8Array, wasm: ArrayBuffer, glue: string) {
  ort.env.wasm.wasmBinary = wasm;
  ort.env.wasm.wasmPaths = { mjs: glue };
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1)) : 1;
  return ort.InferenceSession.create(model, { executionProviders: ["wasm"] });
}

async function mark(session: ort.InferenceSession, words: string[]): Promise<{ word: string; inner: number; last: number }[]> {
  const text = words.join(" ");
  const n = text.length;
  const ids = BigInt64Array.from([...text], (c) => BigInt(LETTERS.indexOf(c) + 3));
  const out = await session.run({
    [session.inputNames[0]]: new ort.Tensor("int64", ids, [1, n]),
    [session.inputNames[1]]: new ort.Tensor("bool", new Uint8Array(n * n).fill(1), [1, 1, n, n]),
  });
  const scores = out[session.outputNames[0]].data as Float32Array;
  const width = MARKS.length;
  let at = 0;
  return words.map((w) => {
    let word = "", inner = 1, last = 1;
    [...w].forEach((c, i) => {
      const row = scores.subarray(at * width, ++at * width);
      let top = 0;
      row.forEach((v, k) => v > row[top] && (top = k));
      const sure = 1 / row.reduce((sum, v) => sum + Math.exp(v - row[top]), 0);
      if (i === w.length - 1) last = sure;
      else inner = Math.min(inner, sure);
      word += c + MARKS[top];
    });
    at++; // the space
    return { word: sukuns(tidy(word)), inner, last };
  });
}

/** Sukuns that the model often leaves out: on ال before a letter with its own vowel, and on ي or و after a fatha. */
const sukuns = (w: string) =>
  w.replace(/^((?:[وف]َ)?(?:[بك][َِ])?ال)(?=آ|[ء-ي][\u064e-\u0650])/, "$1\u0652").replace(/(\u064e[يو])(?=[ء-ي][\u064b-\u0650])/g, "$1\u0652");

const known = (w: string) => [...w].every((c) => LETTERS.includes(c));

export async function addTashkil(session: ort.InferenceSession, toks: RawToken[]): Promise<Vowelled[]> {
  const out: Vowelled[] = toks.map((t) => ({ ...t, word: t.src, unsure: true, ending: false }));
  for (const run of chunks(toks)) {
    const plain = run.map((i) => bare(toks[i].src));
    if (!plain.every(known)) continue;
    const got = await mark(session, plain);
    run.forEach((i, k) => {
      const t = out[i], g = got[k];
      if (vowelledInSource(t)) Object.assign(t, { word: tidy(t.src), unsure: false });
      else if (plain[k].length > 1) Object.assign(t, { word: g.word, unsure: g.inner < SURE, ending: g.last < SURE });
      else t.unsure = false;
    });
  }
  // the helping vowel before ال
  out.forEach((t, i) => {
    const next = out[i + 1];
    if (!next || !bare(next.src).startsWith("ا") || STOP.test(next.pre) || !t.word.endsWith("\u0652") || t.word.length < 3) return;
    t.word = t.word.slice(0, -1) + (/ه[\u064f\u0650]مْ$/.test(t.word) ? "\u064f" : t.word.endsWith("مِنْ") ? "\u064e" : "\u0650");
    t.ending = false;
  });
  return out;
}

/** Take the inner vowels of a dictionary reading, and keep the last vowel the sentence asks for. */
export function withDictionary(word: string, diac: string): string | undefined {
  const a = letters(word), b = letters(reading(diac));
  if (a.length !== b.length || a.some(([c], i) => c !== b[i][0])) return undefined;
  const last = a.length - 1;
  const vowel = ([, m]: Letter) => [...m].filter((c) => HARAKAT.includes(c) && c !== "\u0651");
  if (vowel(a[last]).length) b[last][1] = new Set([...[...b[last][1]].filter((c) => c === "\u0651"), ...vowel(a[last])]);
  return sukuns(tidy(b.map(([c, m]) => c + [...m].join("")).join("")));
}
