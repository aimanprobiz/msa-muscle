import { useRef, useState } from "react";
import { isPage, WHOLE, type Corners } from "./prep/photo";
import { openShot, type Shot } from "./prep/shot";
import { Icon, Sheet } from "./ui";

/** Photos of pages, before they are read: take or choose them, put them in order, and mark the page in each. */
export function Photos({ shots, set, read }: { shots: Shot[]; set: (to: (old: Shot[]) => Shot[]) => void; read: () => void }) {
  const [open, setOpen] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const at = shots.findIndex((s) => s.id === open);
  const shot = shots[at] as Shot | undefined;
  const change = (to: Shot) => set((old) => old.map((s) => (s.id === to.id ? to : s)));

  async function add(files: File[]) {
    setError(undefined);
    setBusy(true);
    let lost = 0;
    // a phone may hand several photos over in any order, so the first one taken comes first
    for (const f of files.sort((a, b) => a.lastModified - b.lastModified)) {
      const s = await openShot(f).catch(() => void lost++);
      if (s) set((old) => [...old, s]);
    }
    setBusy(false);
    if (lost) setError(`${lost === 1 ? "One picture" : `${lost} pictures`} couldn't be opened. Use JPEG or PNG pictures.`);
  }
  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])];
    e.target.value = "";
    if (files.length) void add(files);
  };
  const move = (by: number) => set((old) => {
    const to = [...old];
    [to[at], to[at + by]] = [to[at + by], to[at]];
    return to;
  });

  return (
    <>
      <p className="lead">Photograph one page at a time, from straight above and in good light. The app reads the words on this device, and the photos stay here.</p>
      <div className="adds">
        {/* only phones and tablets open the camera from here */}
        {matchMedia("(pointer: coarse)").matches && (
          <label className={shots.length ? "line" : "main"}>
            <Icon name="camera" />{shots.length ? "Take the next page" : "Take a photo"}
            <input type="file" accept="image/*" capture="environment" onChange={pick} />
          </label>
        )}
        <label className="line">
          <Icon name="add" />Choose photos
          <input type="file" accept="image/*" multiple onChange={pick} />
        </label>
      </div>
      {busy && <p role="status" className="soft">Opening the photos…</p>}
      {error && <p role="alert" className="error">{error}</p>}
      {shots.length > 0 && (
        <>
          <p className="soft">The green line shows what is read. Tap a photo to move the line, turn the photo or change the order.</p>
          <ol className="shots">
            {shots.map((s, i) => (
              <li key={s.id}>
                <button aria-label={`Photo ${i + 1}`} onClick={() => setOpen(s.id)}><Frame shot={s} /></button>
                <span className="soft" aria-hidden="true">{i + 1}</span>
              </li>
            ))}
          </ol>
          <button className="main" disabled={busy} onClick={read}>Read {shots.length} {shots.length === 1 ? "page" : "pages"}</button>
        </>
      )}
      <Sheet open={!!shot} close={() => setOpen(undefined)} title={`Photo ${at + 1} of ${shots.length}`}>
        {shot && (
          <>
            <p className="soft">Drag the corners so that the line goes around one page.</p>
            <Frame shot={shot} set={(corners) => change({ ...shot, corners })} />
            <div className="adds">
              <button className="line" onClick={() => void openShot(shot.file, (shot.turn + 1) % 4, shot.id).then(change)}><Icon name="turn" />Turn</button>
              <button className="line" onClick={() => change({ ...shot, corners: WHOLE })}>Whole photo</button>
              {shots.length > 1 && <button className="line" disabled={at === 0} onClick={() => move(-1)}>Earlier</button>}
              {shots.length > 1 && <button className="line" disabled={at + 1 === shots.length} onClick={() => move(1)}>Later</button>}
              <button className="line danger" onClick={() => { setOpen(undefined); set((old) => old.filter((s) => s.id !== shot.id)); }}><Icon name="trash" />Remove</button>
            </div>
            <button className="main wide" onClick={() => setOpen(undefined)}>Done</button>
          </>
        )}
      </Sheet>
    </>
  );
}

const NAMES = ["Top left", "Top right", "Bottom right", "Bottom left"];
const KEYS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** A photo with a line around its page. With `set`, the corners can be moved. */
function Frame({ shot: { view, width, height, corners }, set }: { shot: Shot; set?: (c: Corners) => void }) {
  const box = useRef<HTMLDivElement>(null);
  /** which corner is held, and how far from its middle */
  const held = useRef<[number, number, number]>(undefined);
  const put = (k: number, x: number, y: number) => {
    const to = corners.map((c, i) => (i === k ? [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))] : c)) as Corners;
    if (isPage(to)) set!(to);
  };
  const place = (e: React.PointerEvent) => {
    const b = box.current!.getBoundingClientRect();
    return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height];
  };
  return (
    <div className={set ? "photo large" : "photo"} ref={box} style={{ aspectRatio: `${width} / ${height}`, ["--shape" as string]: width / height }}>
      <img src={view} alt="" draggable={false} />
      <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
        <path className="off" fillRule="evenodd" d={`M0 0H1V1H0zM${corners.map((c) => c.join(" ")).join("L")}z`} />
        <path className="edge" d={`M${corners.map((c) => c.join(" ")).join("L")}z`} />
      </svg>
      {set && corners.map(([x, y], k) => (
        <button
          key={k}
          className="corner"
          aria-label={`${NAMES[k]} corner. Move it with the arrow keys.`}
          style={{ left: `${100 * x}%`, top: `${100 * y}%` }}
          onPointerDown={(e) => {
            const [px, py] = place(e);
            held.current = [k, x - px, y - py];
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (held.current?.[0] !== k) return;
            const [px, py] = place(e);
            put(k, px + held.current[1], py + held.current[2]);
          }}
          onPointerUp={() => (held.current = undefined)}
          onPointerCancel={() => (held.current = undefined)}
          onKeyDown={(e) => {
            const d = KEYS[e.key];
            if (!d) return;
            e.preventDefault();
            put(k, x + d[0] / 100, y + d[1] / 100);
          }}
        />
      ))}
    </div>
  );
}
