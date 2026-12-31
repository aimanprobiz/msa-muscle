// @ts-expect-error The package has no types. What is used of it is described below.
import Core from "tesseract.js-core/tesseract-core-simd-lstm.js";
import { toBmp, type Grey, type Seen } from "./scan";

/** The letter reader: Tesseract, with the Arabic letters it was taught. */

interface Api {
  Init(path: null, language: string, engine: number): number;
  SetVariable(name: string, value: string): void;
  SetImageFile(turn: number, angle: number): number;
  Recognize(monitor: null): number;
  GetJSONText(): string;
}
interface Module {
  FS: { writeFile(path: string, data: Uint8Array): void };
  TessBaseAPI: new () => Api;
}
interface Found {
  blocks: { paragraphs: { lines: { text: string; bbox: { x0: number; y0: number; x1: number; y1: number }; rowAttributes?: { row_height?: number; rowHeight?: number } }[] }[] }[];
}

export type Read = (page: Grey, letters: number) => Seen[];

/** `letters` are the files with what the reader was taught. Each reads on its own. */
export async function openLetters(wasm: ArrayBuffer | Uint8Array, letters: Uint8Array[]): Promise<Read> {
  const m = (await (Core as unknown as (o: object) => Promise<Module>)({ wasmBinary: wasm, print: () => {}, printErr: () => {} }));
  const apis = letters.map((data, i) => {
    m.FS.writeFile(`./ara${i}.traineddata`, data);
    const api = new m.TessBaseAPI();
    if (api.Init(null, `ara${i}`, 1)) throw new Error("The letter reader didn't start");
    api.SetVariable("tessedit_pageseg_mode", "6");
    return api;
  });
  return (page, i) => {
    m.FS.writeFile("/input", toBmp(page));
    const api = apis[i];
    if (api.SetImageFile(1, 0) === 1) throw new Error("The page couldn't be read");
    api.Recognize(null);
    const { blocks } = JSON.parse(api.GetJSONText()) as Found;
    return (blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.map(({ text, bbox: { x0, x1, y0, y1 }, rowAttributes: r }) => ({
      text, left: x0 / page.width, right: x1 / page.width, y: (y0 + y1) / 2 / page.width, size: (r?.row_height ?? r?.rowHeight ?? y1 - y0) / page.width,
    }))));
  };
}
