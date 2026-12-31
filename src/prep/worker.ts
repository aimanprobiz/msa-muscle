import type { InferenceSession } from "onnxruntime-web/wasm";
import { explainAlone, prepare } from "./prepare";
import { Repair } from "./repair";
import { loadModel } from "./tashkil";
import { glueUrl, loadModelFiles, loadWords, type Progress } from "./tools";
import { Words } from "./words";

/** The slow work happens here, so that the page stays smooth. Jobs run one after another. */

export type Job = { id: number; check: string[][] } | { id: number; prepare: string[] } | { id: number; explain: string };
export type News = { id: number; stage: "download" | "work"; share: number } | { id: number; done: unknown } | { id: number; failed: "download" | "work" };

let words: Promise<Words> | undefined;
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
        const repair = new Repair(await getWords(share));
        stage = "work";
        const done = job.check.map((page, i) => {
          if (i % 10 === 0) share(i / job.check.length);
          return repair.check(page);
        });
        tell({ id, done });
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
