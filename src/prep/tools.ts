import modelUrl from "../tools/tashkil.bin?url";
import wordsUrl from "../tools/words.bin?url";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
export { default as glueUrl } from "onnxruntime-web/ort-wasm-simd-threaded.mjs?url";

/** The dictionary and the tashkil model. They are downloaded once and then stay on the device. */

const CACHE = "tools";
export type Progress = (share: number) => void;

async function load(url: string, progress?: Progress): Promise<ArrayBuffer> {
  const cache = await caches.open(CACHE).catch(() => undefined); // private windows may refuse
  const kept = await cache?.match(url);
  if (kept) return kept.arrayBuffer();
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error("download");
  const total = Number(res.headers.get("content-length")) || 0;
  const pieces: Uint8Array<ArrayBuffer>[] = [];
  let got = 0;
  for (const reader = res.body.getReader(); ; ) {
    const { done, value } = await reader.read();
    if (done) break;
    pieces.push(value);
    got += value.length;
    if (total) progress?.(Math.min(1, got / total));
  }
  const data = await new Blob(pieces).arrayBuffer();
  await cache?.put(url, new Response(data)).catch(() => {});
  return data;
}

const unzip = (data: ArrayBuffer) => new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip")));

export const loadWords = async (progress?: Progress) => (await unzip(await load(wordsUrl, progress))).text();

export async function loadModelFiles(progress?: Progress): Promise<[Uint8Array, ArrayBuffer]> {
  const shares = [0, 0];
  const tell = (i: number) => (s: number) => {
    shares[i] = s;
    progress?.((shares[0] + shares[1]) / 2);
  };
  const [model, wasm] = await Promise.all([load(modelUrl, tell(0)), load(wasmUrl, tell(1))]);
  // files of an older version of the app are no longer needed
  const cache = await caches.open(CACHE).catch(() => undefined);
  const mine = [modelUrl, wordsUrl, wasmUrl].map((u) => new URL(u, self.location.href).href);
  for (const old of (await cache?.keys()) ?? []) if (!mine.includes(old.url)) await cache?.delete(old);
  return [new Uint8Array(await unzip(model).arrayBuffer()), wasm];
}
