import type { InferenceSession } from "onnxruntime-web/wasm";
import { explainAlone, prepare } from "./prepare";
import { Repair } from "./repair";
import { settle, type Seen } from "./scan";
import { loadModel } from "./tashkil";
import { glueUrl, loadModelFiles, loadWords, type Progress } from "./tools";
import { Words } from "./words";

/** The slow work happens here, so that the page stays smooth. Jobs run one after another. */

export type Job = { id: number; check: string[][]; whole?: boolean } | { id: number; prepare: string[] } | { id: number; explain: string } | { id: number; settle: Seen[][] };
export type News = { id: number; stage: "download" | "work"; share: number } | { id: number; done: unknown } | { id: number; failed: "download" | "work" };

let words: Promise<Words> | undefined;
let repair: Repair | undefined;
let session: Promise<InferenceSession> | undefined;

/** Load once, and allow another try after a failure. */
const getWords = (p?: Progress) => (words ??= loadWords(p).then((t) => new Words(t)).catch((e) => { words = undefined; throw e; }));
const getSession = (p?: Progress) => (session ??= loadModelFiles(p).then(([m, w]) => loadModel(m, w, new URL(glueUrl, self.location.href).href)).catch((e) => { session = undefined; throw e; }));

const tell = (news: News) => postMessage(news);
let queue = Promise.resolve();

onmessage = ({ data: job }: MessageEvent<Job>) => {
  queue = queue.then(async () => {
    const { id } = job;
    let stage: "download" | "work" = "download";
    const share = (s: number) => tell({ id, stage, share: s });
    try {
      if ("check" in job) {
        repair ??= new Repair(await getWords(share));
        stage = "work";
        const { check, whole } = job, by = repair;
        const done = check.map((page, i) => {
          if (i % 10 === 0) share(i / check.length);
          return by.check(page, whole);
        });
        tell({ id, done });
      } else if ("settle" in job) {
        const by = (repair ??= new Repair(await getWords(share)));
        tell({ id, done: settle(job.settle, (w) => by.cost(w)) });
      } else if ("explain" in job) {
        tell({ id, done: explainAlone(job.explain, await getWords()) });
      } else {
        const dictionary = await getWords();
        const model = await getSession(share);
        stage = "work";
        tell({ id, done: await prepare(job.prepare, dictionary, model, share) });
      }
    } catch (e) {
      console.warn(e);
      tell({ id, failed: stage });
    }
  });
};
