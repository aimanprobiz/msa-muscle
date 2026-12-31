import glue from "@browsermt/bergamot-translator/worker/bergamot-translator-worker.js?raw";
import { loadTranslator } from "./tools";

/** Translates Arabic into rough English on this device, with the model that Firefox uses. */

export type EnglishJob = { id: number; texts: string[] };
export type EnglishNews = { id: number; share: number } | { id: number; done: string[] } | { id: number; failed: "download" | "work" };

interface List<T> { push_back(x: T): void; get(i: number): T; delete(): void }
interface Memory { getByteArrayView(): Int8Array }
interface Engine {
  asm: Record<string, (...a: unknown[]) => unknown>;
  AlignedMemory: new (size: number, align: number) => Memory;
  AlignedMemoryList: new () => List<Memory>;
  VectorString: new () => List<string>;
  VectorResponseOptions: new () => List<object>;
  TranslationModel: new (config: string, model: Memory, lex: Memory, vocabs: List<Memory>, quality: null) => object;
  BlockingService: new (o: { cacheSize: number }) => { translate(m: object, texts: List<string>, o: List<object>): List<{ getTranslatedText(): string }> };
}

/** The names under which the engine asks for its own arithmetic. */
const SUMS = {
  int8_prepare_a: "int8PrepareAFallback", int8_prepare_b: "int8PrepareBFallback", int8_prepare_b_from_transposed: "int8PrepareBFromTransposedFallback",
  int8_prepare_b_from_quantized_transposed: "int8PrepareBFromQuantizedTransposedFallback", int8_prepare_bias: "int8PrepareBiasFallback",
  int8_multiply_and_add_bias: "int8MultiplyAndAddBiasFallback", int8_select_columns_of_b: "int8SelectColumnsOfBFallback",
};

const CONFIG = `beam-size: 1
normalize: 1.0
word-penalty: 0
cpu-threads: 0
gemm-precision: int8shiftAlphaAll
skip-cost: true
alignment: soft
quiet: true
quiet-translation: true
max-length-break: 128
mini-batch-words: 1024
workspace: 128
max-length-factor: 2.0
`;

const startEngine = (wasm: ArrayBuffer) => new Promise<Engine>((ok, fail) => {
  const m = {
    print: () => {}, printErr: () => {},
    instantiateWasm: (info: WebAssembly.Imports, accept: (i: WebAssembly.Instance) => void) => {
      const sums = Object.fromEntries(Object.entries(SUMS).map(([to, from]) => [to, (...a: unknown[]) => (m as unknown as Engine).asm[from](...a)]));
      WebAssembly.instantiate(wasm, { ...info, wasm_gemm: sums }).then(({ instance }) => accept(instance)).catch(fail);
      return {};
    },
    onRuntimeInitialized: () => ok(m as unknown as Engine),
  };
  // the engine's own script is made for an older kind of worker and looks for this name
  (self as unknown as { Module: object }).Module = m;
  (0, eval)(glue);
});

type Translate = (texts: string[]) => string[];

async function open(share: (s: number) => void, ready: () => void): Promise<Translate> {
  const [wasm, model, lex, vocab] = await loadTranslator(share);
  ready();
  const e = await startEngine(wasm);
  const put = (data: Uint8Array, align: number) => {
    const memory = new e.AlignedMemory(data.length, align);
    memory.getByteArrayView().set(data);
    return memory;
  };
  const vocabs = new e.AlignedMemoryList();
  vocabs.push_back(put(vocab, 64));
  const translator = new e.TranslationModel(CONFIG, put(model, 256), put(lex, 64), vocabs, null);
  const service = new e.BlockingService({ cacheSize: 0 });
  return (texts) => {
    const list = new e.VectorString(), options = new e.VectorResponseOptions();
    for (const t of texts) {
      list.push_back(t);
      options.push_back({ alignment: false, html: false, qualityScores: false });
    }
    const got = service.translate(translator, list, options);
    const out = texts.map((_, i) => got.get(i).getTranslatedText());
    [list, options, got].forEach((x) => x.delete());
    return out;
  };
}

let translate: Promise<Translate> | undefined;
let queue = Promise.resolve();
const tell = (n: EnglishNews) => postMessage(n);

onmessage = ({ data: { id, texts } }: MessageEvent<EnglishJob>) => {
  queue = queue.then(async () => {
    let stage: "download" | "work" = translate ? "work" : "download";
    try {
      translate ??= open((share) => tell({ id, share }), () => (stage = "work"));
      const run = await translate;
      stage = "work";
      tell({ id, done: run(texts) });
    } catch (e) {
      console.warn(e);
      translate = undefined;
      tell({ id, failed: stage });
    }
  });
};
