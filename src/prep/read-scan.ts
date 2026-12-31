import type { PDFDocumentProxy } from "pdfjs-dist";
import { settlePage } from "./desk";
import { dropRunning, shapeOf, toParagraphs, type Line } from "./layout";
import { pagePicture } from "./pdf";
import type { Seen } from "./scan";
import type { ScanNews } from "./scan-worker";

export interface ScanPage {
  paras: string[];
  /** words that may be misread */
  doubt: string[];
  /** the reading was ended before this page */
  missing: boolean;
}

export interface Reading {
  pages: Promise<ScanPage[]>;
  /** end early and keep the pages that are done, or drop everything */
  stop: (keep: boolean) => void;
}

/** Read the pages of a scan, from `first` to `last`. A phone reads one or two at a time, a computer up to three. */
export function readScan(doc: PDFDocumentProxy, first: number, last: number, news: (n: { download: number } | { read: number }) => void): Reading {
  const cores = navigator.hardwareConcurrency || 2;
  const count = Math.min(last - first + 1, cores >= 8 ? 3 : cores >= 4 ? 2 : 1);
  const workers: Worker[] = [];
  const done: Seen[][] = [];
  let next = first, read = 0, ended = false;
  let end!: (e?: unknown) => void;
  const over = new Promise<void>((ok, fail) => (end = (e) => {
    ended = true;
    workers.forEach((w) => w.terminate());
    e ? fail(e) : ok();
  }));

  const ask = (w: Worker, n: number) => pagePicture(doc, n).then((p) => new Promise<Seen[][]>((ok, fail) => {
    w.onerror = () => fail(navigator.onLine ? "work" : "download");
    w.onmessage = ({ data }: MessageEvent<ScanNews>) => {
      if ("share" in data) news({ download: data.share });
      else if ("failed" in data) fail(data.failed);
      else ok(data.readings);
    };
    w.postMessage(p, [p.data.buffer]);
  }));

  const run = async (w: Worker) => {
    while (!ended && next <= last) {
      const n = next++;
      const lines = await settlePage(await ask(w, n));
      if (ended) return;
      done[n - first] = lines;
      news({ read: ++read });
    }
  };
  for (let i = 0; i < count; i++) workers.push(new Worker(new URL("./scan-worker.ts", import.meta.url), { type: "module" }));
  // the first page also fetches the files, so the others start once they are there
  void run(workers[0]).then(() => read === last - first + 1 && end(), end);
  const others = workers.slice(1);
  const begin = news;
  news = (n) => {
    begin(n);
    if ("read" in n) others.splice(0).forEach((w) => void run(w).then(() => read === last - first + 1 && end(), end));
  };

  return {
    stop: (keep) => end(keep ? undefined : "stopped"),
    pages: over.then(() => {
      const lines = Array.from({ length: last - first + 1 }, (_, i): Line[] => (done[i] ?? []).filter((l) => l.text).map((l) => ({ ...l, y: -l.y })));
      const kept = dropRunning(lines);
      const shape = shapeOf(kept);
      return kept.map((l, i) => ({ paras: toParagraphs(l, shape), doubt: [...new Set(l.flatMap((x) => (x as Line & Seen).doubt ?? []))], missing: !done[i] }));
    }),
  };
}
