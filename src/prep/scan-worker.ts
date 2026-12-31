import { openLetters, type Read } from "./letters";
import { look, type Grey, type Seen } from "./scan";
import { loadReader } from "./tools";

/** Reads one scanned page at a time. Several of these work side by side. */

export type ScanNews = { share: number } | { readings: Seen[][] } | { failed: "download" | "work" };

let reader: Promise<Read> | undefined;
const tell = (n: ScanNews) => postMessage(n);

onmessage = async ({ data }: MessageEvent<Grey>) => {
  let stage: "download" | "work" = "download";
  try {
    reader ??= loadReader((share) => tell({ share })).then(([wasm, ...letters]) => {
      stage = "work";
      return openLetters(wasm, letters);
    });
    const read = await reader;
    stage = "work";
    tell({ readings: look(data, read) });
  } catch (e) {
    console.warn(e);
    reader = undefined;
    tell({ failed: stage });
  }
};
