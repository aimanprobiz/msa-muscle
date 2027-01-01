import { useEffect, useRef } from "react";

/** The small set of parts that every screen is built from. */

const ICONS = {
  home: "M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z",
  review: "M4 8.5h12a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM7 5.5V4.6a.6.6 0 0 1 .6-.6H19a1 1 0 0 1 1 1v11.4a.6.6 0 0 1-.6.6h-.9M7.8 14.3l1.9 1.9 3.6-3.9",
  words: "M12 4.200l2.400 4.900 5.400.8-3.900 3.800.9 5.400-4.800-2.500-4.800 2.500.9-5.400L4.200 9.900l5.400-.8z",
  mark: "M7 4h10a1 1 0 0 1 1 1v15l-6-4.200L6 20V5a1 1 0 0 1 1-1z",
  settings: "M4 7h8.5M17.5 7H20M4 17h2.5M11.5 17H20M12.5 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M6.5 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0",
  person: "M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4.5 20c.6-4 3.600-6 7.500-6s6.900 2 7.500 6",
  devices: "M10 17.500H3M5 15V6a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v1.500M14.500 10.500h5a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1v-7.500a1 1 0 0 1 1-1zM16.500 17.500h1",
  back: "M14.5 5.5 8 12l6.5 6.5",
  ahead: "M9.5 5.500 16 12l-6.500 6.500",
  close: "M6 6l12 12M18 6 6 18",
  contents: "M9 6.500h11M9 12h11M9 17.500h11M4.5 6.500h.01M4.5 12h.01M4.5 17.500h.01",
  globe: "M3.5 12a8.5 8.5 0 1 0 17 0 8.5 8.5 0 1 0-17 0M3.5 12h17M12 3.500c-5 5-5 12 0 17M12 3.500c5 5 5 12 0 17",
  text: "M3 18 8 6l5 12M4.8 14h6.400M15 18l3-7.5 3 7.500M16.1 15.500h3.8",
  add: "M12 5v14M5 12h14",
  more: "M5.5 12h.01M12 12h.01M18.5 12h.01",
  down: "M6 9.500l6 6 6-6",
  book: "M12 6.500C9.5 5 6.5 4.7 3.5 5v13c3-.3 6 0 8.5 1.500M12 6.500C14.5 5 17.5 4.7 20.5 5v13c-3-.3-6 0-8.5 1.500M12 6.500v13",
  file: "M13.5 3.500H7a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V8zM13.5 3.500V8H18M9 12.500h6M9 16h4",
  paste: "M9 5H6.500a1 1 0 0 0-1 1v13.500a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1H15M9 3.500h6v3H9zM9 11.500h6M9 15.500h4",
  camera: "M4 8.500h3.500L9 6h6l1.500 2.500H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.500a1 1 0 0 1 1-1zM8.700 13.500a3.300 3.300 0 1 0 6.600 0 3.300 3.300 0 1 0-6.600 0",
  turn: "M19 12a7 7 0 1 1-2.500-5.400L19 9M19 4.500V9h-4.500",
  pen: "M5 19l1-4L16.500 4.500l3 3L9 18zM14 7l3 3",
  sound: "M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11",
  stop: "M7 7h10v10H7z",
  trash: "M4.5 6.500h15M9.5 6.500V4h5v2.500M6.5 6.500l1 13.500h9l1-13.500M10.2 10.500v6M13.8 10.500v6",
  search: "M4.5 10.500a6 6 0 1 0 12 0 6 6 0 1 0-12 0M15 15l5 5",
  save: "M12 4v11M7.5 10.5 12 15l4.5-4.500M5 19.500h14",
  warning: "M12 4 21 19.500H3zM12 10v4.500M12 17h.01",
  restore: "M12 15V4M7.5 8.5 12 4l4.5 4.500M5 19.500h14",
} as const;
export type IconName = keyof typeof ICONS;

export const Icon = ({ name, filled }: { name: IconName; filled?: boolean }) => (
  <svg className="icon" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
    <path d={ICONS[name]} fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={name === "more" ? 3 : 1.8} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** A few choices side by side, one of them chosen. */
export function Choice<T extends string>({ name, legend, options, value, set, hideLegend }: { name: string; legend: string; options: readonly (readonly [T, string])[]; value: T; set: (v: T) => void; hideLegend?: boolean }) {
  return (
    <fieldset className="choice">
      <legend className={hideLegend ? "sr" : undefined}>{legend}</legend>
      <div>
        {options.map(([v, label]) => (
          <label key={v}>
            <input type="radio" name={name} checked={value === v} onChange={() => set(v)} />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Switch({ label, on, set }: { label: string; on: boolean; set: (on: boolean) => void }) {
  return (
    <button className="switch" role="switch" aria-checked={on} onClick={() => set(!on)}>
      <span>{label}</span>
      <i aria-hidden="true" />
    </button>
  );
}

/** A panel over the screen: at the bottom of a phone, in the middle of a computer. */
export function Sheet({ open, close, title, children }: { open: boolean; close: () => void; title: string; children: React.ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = box.current!;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={box} className="modal" aria-label={title} onClose={close} onClick={(e) => e.target === box.current && close()}>
      <div>
        <div className="head">
          <h2>{title}</h2>
          <button className="icon-only" aria-label="Close" onClick={close}><Icon name="close" /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export const Bar = ({ share, label }: { share: number; label: string }) => (
  <span className="progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}><i style={{ width: `${Math.min(100, share * 100)}%` }} /></span>
);
