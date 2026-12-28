/** The tashkil switch as one key of a tool bar: a letter that shows its vowel or not. */
export const TashkilTool = ({ on, set }: { on: boolean; set: (on: boolean) => void }) => (
  <button className="tool" role="switch" aria-checked={on} onClick={() => set(!on)}>
    <span className="icon ar" lang="ar" aria-hidden="true">{on ? "بَ" : "ب"}</span>
    <span>Tashkil</span>
  </button>
);
