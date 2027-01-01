import { findPage, WHOLE, type Corners } from "./photo";
import { toGrey, type Grey } from "./scan";

/** Photos of pages: opened on the device, turned upright, and handed on for reading. */

export interface Shot {
  id: string;
  file: File;
  /** quarter turns to the right */
  turn: number;
  corners: Corners;
  /** a small upright picture, and its size */
  view: string;
  width: number;
  height: number;
}

const VIEW = 1000;

/** The photo upright, with at most `most` dots. Phones already note which way up they were held, and the browser heeds that. */
async function upright(file: File, turn: number, most: (w: number, h: number) => number): Promise<HTMLCanvasElement> {
  const picture = await createImageBitmap(file);
  const { width: w, height: h } = picture;
  const by = Math.min(1, most(w, h));
  const canvas = document.createElement("canvas");
  const [cw, ch] = [Math.round(w * by), Math.round(h * by)];
  [canvas.width, canvas.height] = turn % 2 ? [ch, cw] : [cw, ch];
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#fff"; // a clear picture has paper behind it
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.imageSmoothingQuality = "high";
  c.translate(canvas.width / 2, canvas.height / 2);
  c.rotate((turn * Math.PI) / 2);
  c.drawImage(picture, -cw / 2, -ch / 2, cw, ch);
  picture.close();
  return canvas;
}

const greyOf = (c: HTMLCanvasElement): Grey => toGrey(c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data, c.width, c.height);

/** Fails when the browser can't open the picture. */
export async function openShot(file: File, turn = 0, id: string = crypto.randomUUID()): Promise<Shot> {
  const canvas = await upright(file, turn, (w, h) => VIEW / Math.max(w, h));
  const { width, height } = canvas;
  const small = document.createElement("canvas");
  const by = Math.min(1, 400 / Math.max(width, height));
  small.width = Math.max(1, Math.round(width * by));
  small.height = Math.max(1, Math.round(height * by));
  small.getContext("2d")!.drawImage(canvas, 0, 0, small.width, small.height);
  return { id, file, turn, corners: findPage(greyOf(small)) ?? WHOLE, view: canvas.toDataURL("image/jpeg", 0.8), width, height };
}

/** The photo, large enough to read. */
export async function shotPicture(s: Shot): Promise<Grey> {
  const canvas = await upright(s.file, s.turn, (w, h) => Math.sqrt(9e6 / (w * h)));
  const grey = greyOf(canvas);
  canvas.width = canvas.height = 0; // gives the memory back at once
  return grey;
}

/** Draw the part of the photo that holds the page. Returns a function that stops drawing. */
export function drawShot(s: Shot, canvas: HTMLCanvasElement, width: number): () => void {
  let stopped = false;
  const xs = s.corners.map((c) => c[0]), ys = s.corners.map((c) => c[1]);
  const [l, t] = [Math.min(...xs), Math.min(...ys)], [w, h] = [Math.max(...xs) - l, Math.max(...ys) - t];
  void upright(s.file, s.turn, (pw, ph) => (width * Math.min(2, window.devicePixelRatio || 1)) / (w * (s.turn % 2 ? ph : pw))).then((from) => {
    if (stopped) return;
    canvas.width = Math.round(from.width * w);
    canvas.height = Math.round(from.height * h);
    canvas.getContext("2d")!.drawImage(from, -from.width * l, -from.height * t);
  }).catch(() => {});
  return () => void (stopped = true);
}
