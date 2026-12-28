/** The eight-pointed star of old bindings and chapter openings. */
export const Star = () => (
  <svg className="star" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="1.4"><rect x="11" y="11" width="26" height="26" /><rect x="11" y="11" width="26" height="26" transform="rotate(45 24 24)" /><circle cx="24" cy="24" r="6" /></g>
  </svg>
);

const CLOTH = ["#2c5247", "#5b2a30", "#2b3f5c", "#5a4327"];
/** A book always gets the same colour. */
const clothOf = (id: string) => CLOTH[[...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % CLOTH.length];

/** Cloth binding with a gold frame. */
export function Cover({ id, title, author }: { id: string; title: string; author?: string }) {
  return (
    <span className="cover" style={{ "--cloth": clothOf(id) } as React.CSSProperties} lang="ar" dir="auto">
      <span>
        <span className="ar">{title}</span>
        <Star />
        {author && <span className="ar by">{author}</span>}
      </span>
    </span>
  );
}

/** The same binding, small, for a list. */
export const Binding = ({ id }: { id: string }) => (
  <span className="binding" style={{ "--cloth": clothOf(id) } as React.CSSProperties} aria-hidden="true"><Star /></span>
);
