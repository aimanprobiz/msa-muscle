import { flatten, type Corners } from "./photo";
import { openLetters, type Read } from "./letters";
import { look, type Grey, type Seen } from "./scan";
import { loadReader } from "./tools";

/** Reads one scanned or photographed page at a time. Several of these work side by side. */

export type ScanNews = { share: number } | { readings: Seen[][] } | { failed: "download" | "work" };

/** A photo comes with the corners of the page in it. */
export type ScanJob = Grey & { corners?: Corners };

let reader: Promise<Read> | undefined;
const tell = (n: ScanNews) => postMessage(n);

onmessage = async ({ data }: MessageEvent<ScanJob>) => {
  let stage: "download" | "work" = "download";
  try {
    reader ??= loadReader((share) => tell({ share })).then(([wasm, ...letters]) => {
      stage = "work";
      return openLetters(wasm, letters);
    });
    const read = await reader;
    stage = "work";
    tell({ readings: look(data.corners ? flatten(data, data.corners) : data, read) });
  } catch (e) {
    console.warn(e);
    reader = undefined;
    tell({ failed: stage });
  }
};
