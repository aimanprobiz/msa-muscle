import type { EnglishJob, EnglishNews } from "./english-worker";

/** Hands Arabic to the translator in the background, and gives its memory back when it rests. */

let worker: Worker | undefined;
let jobs = 0;
let resting = 0;
const open = new Map<number, { done: (t: string[]) => void; fail: (why: "download" | "work") => void; news: (share: number) => void }>();

function stop(why: "download" | "work") {
  worker?.terminate();
  worker = undefined;
  const lost = [...open.values()];
  open.clear();
  lost.forEach((j) => j.fail(why));
}

/** Fails with "download" or "work". */
export function toEnglish(texts: string[], news: (share: number) => void): Promise<string[]> {
  clearTimeout(resting);
  if (!worker) {
    worker = new Worker(new URL("./english-worker.ts", import.meta.url), { type: "module" });
    worker.onerror = () => stop(navigator.onLine ? "work" : "download");
    worker.onmessage = ({ data }: MessageEvent<EnglishNews>) => {
      const j = open.get(data.id);
      if (!j) return;
      if ("share" in data) return j.news(data.share);
      open.delete(data.id);
      if ("done" in data) j.done(data.done);
      else j.fail(data.failed);
      if (!open.size) resting = window.setTimeout(() => !open.size && stop("work"), 60_000);
    };
  }
  const id = ++jobs;
  return new Promise((done, fail) => {
    open.set(id, { done, fail, news });
    worker!.postMessage({ id, texts } satisfies EnglishJob);
  });
}
