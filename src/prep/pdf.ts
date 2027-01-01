import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import workerUrl from "../tools/pdf.worker.mjs?url";
import { toGrey, type Grey } from "./scan";
import { dropRunning, shapeOf, toLines, toParagraphs, type Line, type Piece } from "./layout";

/** Opens a PDF on the device and takes out its text, page by page. */

const ARABIC = /[\u0620-\u064a\ufb50-\ufdff\ufe70-\ufefc]/g;

export interface Opened {
  doc: PDFDocumentProxy;
  title: string;
  /** paragraphs of each page */
  pages: string[][];
  /** Arabic letters on all pages */
  arabic: number;
}

export class PdfError extends Error {}

export async function openPdf(file: File, progress: (page: number, of: number) => void): Promise<Opened> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  let doc: PDFDocumentProxy;
  try {
    doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 }).promise;
  } catch (e) {
    const locked = e instanceof Error && e.name === "PasswordException";
    throw new PdfError(locked ? "This PDF is locked with a password. Save a copy without the password, then add that copy." : "This file couldn't be opened as a PDF. It may be damaged.");
  }
  const lines: Line[][] = [];
  let arabic = 0;
  for (let i = 1; i <= doc.numPages; i++) {
    progress(i, doc.numPages);
    const page = await doc.getPage(i);
    const { items } = await page.getTextContent();
    const pieces: Piece[] = [];
    for (const x of items) {
      if (!("str" in x)) continue;
      const [, , c, d, left, y] = x.transform as number[];
      pieces.push({ str: x.str, x: left, y, width: x.width, size: Math.hypot(c, d) });
      arabic += x.str.match(ARABIC)?.length ?? 0;
    }
    lines.push(toLines(pieces));
    page.cleanup();
  }
  const kept = dropRunning(lines);
  const shape = shapeOf(kept);
  const { info } = await doc.getMetadata().catch(() => ({ info: {} }));
  const named = String((info as { Title?: string }).Title ?? "").trim();
  const title = /[\u0621-\u064a]{3}/.test(named) ? named : file.name.replace(/\.pdf$/i, "").replace(/[_]+/g, " ").trim();
  return { doc, title, arabic, pages: kept.map((l) => toParagraphs(l, shape)) };
}

/** One page as a picture that is large enough to read. */
export async function pagePicture(doc: PDFDocumentProxy, n: number): Promise<Grey> {
  const page = await doc.getPage(n);
  const { width, height } = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(2600 / Math.min(width, height), Math.sqrt(11e6 / (width * height))) });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  await page.render({ canvas, viewport }).promise;
  const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
  const grey = toGrey(data, canvas.width, canvas.height);
  canvas.width = canvas.height = 0; // gives the memory back at once
  page.cleanup();
  return grey;
}

/** Draw one page into the canvas. Returns a function that stops drawing. */
export function drawPage(doc: PDFDocumentProxy, n: number, canvas: HTMLCanvasElement, width: number): () => void {
  let stopped = false;
  let task: RenderTask | undefined;
  void (async () => {
    const page = await doc.getPage(n);
    if (stopped) return;
    const scale = (width / page.getViewport({ scale: 1 }).width) * Math.min(2, window.devicePixelRatio || 1);
    const viewport = page.getViewport({ scale });
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    task = page.render({ canvas, viewport });
    await task.promise;
  })().catch(() => {});
  return () => {
    stopped = true;
    task?.cancel();
  };
}
