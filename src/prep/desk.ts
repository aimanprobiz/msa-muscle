import type { Book, Entry, Part } from "../book";
import { loadPart, savePart } from "../store";
import type { Checked } from "./repair";
import type { Seen } from "./scan";
import type { Job, News } from "./worker";

/** Hands work to the background worker, and keeps going through a book until every chapter is ready. */

export type Status = { stage: "wait" | "download" | "work"; share: number } | { stage: "ready" } | { stage: "failed"; why: "download" | "work" };
type Ask = { check: string[][]; whole?: boolean } | { prepare: string[] } | { explain: string } | { settle: Seen[][] };

let worker: Worker | undefined;
let jobs = 0;
let resting = 0;
const open = new Map<number, { done: (v: unknown) => void; fail: (why: "download" | "work") => void; news?: (n: { stage: "download" | "work"; share: number }) => void }>();

function stop(why: "download" | "work") {
  worker?.terminate();
  worker = undefined;
  const lost = [...open.values()];
  open.clear();
  lost.forEach((j) => j.fail(why));
}

function ask<T>(job: Ask, news?: (n: { stage: "download" | "work"; share: number }) => void): Promise<T> {
  clearTimeout(resting);
  if (!worker) {
    worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    worker.onerror = () => stop(navigator.onLine ? "work" : "download");
    worker.onmessage = ({ data }: MessageEvent<News>) => {
      const j = open.get(data.id);
      if (!j) return;
      if ("stage" in data) return j.news?.(data);
      open.delete(data.id);
      if ("done" in data) j.done(data.done);
      else j.fail(data.failed);
      // give the memory back when there is nothing left to do
      if (!open.size) resting = window.setTimeout(() => !open.size && stop("work"), 20_000);
    };
  }
  const id = ++jobs;
  return new Promise<T>((done, fail) => {
    open.set(id, { done: done as (v: unknown) => void, fail, news });
    worker!.postMessage({ id, ...job } satisfies Job);
  });
}

export const checkPages = (pages: string[][], news?: (n: { stage: "download" | "work"; share: number }) => void, whole = false) => ask<Checked[]>({ check: pages, whole }, news);

/** The best text from several readings of a scanned page. */
export const settlePage = (readings: Seen[][]) => ask<Seen[]>({ settle: readings });

/** What the dictionary says about one word with its tashkil. */
export const explainWord = (word: string) => ask<{ entry?: Entry; doubt: boolean }>({ explain: word });

interface Place {
  book: string;
  part: number;
}
let queue: Place[] = [];
let current: Place | undefined;
let running = false;
const status = new Map<string, Status>();
const watchers = new Set<(p: Place, s: Status) => void>();
const key = (p: Place) => `${p.book}:${p.part}`;
const same = (a: Place, b?: Place) => a.book === b?.book && a.part === b.part;

function set(p: Place, s: Status) {
  status.set(key(p), s);
  watchers.forEach((w) => w(p, s));
}

export function watch(fn: (p: Place, s: Status) => void): () => void {
  watchers.add(fn);
  return () => void watchers.delete(fn);
}
export const statusOf = (book: string, part: number): Status => status.get(`${book}:${part}`) ?? { stage: "wait", share: 0 };

async function run() {
  if (running) return;
  running = true;
  while ((current = queue.shift())) {
    const at = current;
    try {
      const part = await loadPart(at.book, at.part);
      if (part && !part.paras) {
        const done = await ask<Part>({ prepare: part.raw }, (n) => same(at, current) && set(at, n));
        if (same(at, current)) await savePart(at.book, at.part, done); // the book may have been removed meanwhile
      }
      if (part && current) set(at, { stage: "ready" });
    } catch (why) {
      set(at, { stage: "failed", why: why === "download" ? "download" : "work" });
      if (why === "download") {
        queue = [];
        break;
      }
    }
  }
  current = undefined;
  running = false;
}

/** Prepare every chapter that isn't ready yet, starting with the one that is open. */
export function prepareBook(book: Book, first = 0) {
  if (!book.own) return;
  const rest = queue.filter((p) => p.book !== book.id);
  const mine = book.chapters.map((_, part) => ({ book: book.id, part })).filter((p) => !same(p, current) && statusOf(p.book, p.part).stage !== "ready");
  queue = [...mine.slice(first), ...mine.slice(0, first), ...rest].sort((a, b) => Number(same(b, { book: book.id, part: first })) - Number(same(a, { book: book.id, part: first })));
  void run();
}

export function forgetBook(id: string) {
  queue = queue.filter((p) => p.book !== id);
  if (current?.book === id) current = { book: "", part: -1 };
  for (const k of status.keys()) if (k.startsWith(`${id}:`)) status.delete(k);
}
