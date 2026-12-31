/** The eight-pointed star of old bindings and chapter openings. */
export const Star = () => (
  <svg className="star" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="1.4"><rect x="11" y="11" width="26" height="26" /><rect x="11" y="11" width="26" height="26" transform="rotate(45 24 24)" /><circle cx="24" cy="24" r="6" /></g>
  </svg>
);

/** The colour of a cover, and of the words on it. */
const COVERS = [["#1d4d40", "#f2e7c9"], ["#23395b", "#e9e4d4"], ["#7a3b2e", "#f6e7d6"], ["#c98b3c", "#1e1405"]];
/** A book always gets the same colours. */
const coversOf = (id: string) => COVERS[[...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % COVERS.length];

export function Cover({ id, title, author }: { id: string; title: string; author?: string }) {
  const [cloth, ink] = coversOf(id);
  return (
    <span className="cover" style={{ "--cloth": cloth, "--on-cloth": ink } as React.CSSProperties} lang="ar" dir="auto">
      <span className="ar">{title}</span>
      <Star />
      <span className="ar by">{author}</span>
    </span>
  );
}
