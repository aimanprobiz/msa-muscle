import { useEffect, useRef, useState } from "react";
import type { Token } from "./book";
import { dueWords, graded, keep, nextInterval, useWords, type Grade } from "./saved";
import type { Settings } from "./store";
import { WordDetails } from "./WordCard";

const ROUND = 20;
const GRADES: [Grade, string][] = [["forgot", "Forgot"], ["hard", "Hard"], ["knew", "Knew it"]];

export const inDays = (n: number) => (n <= 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`);
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

export function Sentence({ tokens, hit, tashkil }: { tokens: Token[]; hit: number; tashkil: boolean }) {
  return (
    <p lang="ar" dir="rtl" className="ar sentence">
      {tokens.map((t, i) => <span key={i}>{t[0]}{i === hit ? <mark>{tashkil ? t[2] : t[1]}</mark> : tashkil ? t[2] : t[1]}</span>)}
    </p>
  );
}

interface Props {
  day: number;
  settings: Settings;
  change: (patch: Partial<Settings>) => void;
}

export function Review({ day, settings, change }: Props) {
  const words = useWords();
  const due = dueWords(words, day);
  // The round keeps its order while you go through it. A forgotten word goes to the end.
  const [round, setRound] = useState<{ ids: string[]; done: number }>();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);
  const answer = useRef<HTMLDivElement>(null);
  const w = round && words.find((x) => x.id === round.ids[0] && !x.gone);

  // a word removed in the meantime leaves the round
  useEffect(() => {
    if (round?.ids.length && !w) setRound({ ...round, ids: round.ids.slice(1) });
  }, [round, w]);

  const begin = () => {
    setOpen(false);
    setRound({ ids: due.slice(0, ROUND).map((x) => x.id), done: 0 });
  };

  async function grade(g: Grade) {
    if (!w || !round || busy.current) return;
    busy.current = true;
    try {
      await keep(graded(w, g, day));
      setFailed(false);
      const rest = round.ids.slice(1);
      setRound({ ids: g === "forgot" ? [...rest, w.id] : rest, done: round.done + (g === "forgot" ? 0 : 1) });
      setOpen(false);
      window.scrollTo(0, 0);
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
    }
  }

  useEffect(() => {
    if (!w) return;
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const onControl = (e.target as HTMLElement).closest?.("button, select, input");
      if (!open && e.key === " " && !onControl) {
        e.preventDefault();
        setOpen(true);
      } else if (open && GRADES[Number(e.key) - 1]) void grade(GRADES[Number(e.key) - 1][0]);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  useEffect(() => {
    if (open) answer.current?.focus({ preventScroll: true });
  }, [open]);

  if (!w) {
    const kept = words.filter((x) => !x.gone);
    const next = kept.length ? Math.min(...kept.map((x) => x.due)) - day : 0;
    const finished = round && round.done > 0;
    return (
      <main className="screen">
        <h1>{finished && !due.length ? "Done for today" : "Review"}</h1>
        {finished && <p className="lead">You reviewed {count(round.done, "word")}.</p>}
        {!kept.length ? (
          <p className="lead">You haven't saved any words yet. While you read, tap a word and then tap Save. It will come back here a little later each time you know it.</p>
        ) : due.length ? (
          <>
            <p className="lead">{count(due.length, "word")} {due.length === 1 ? "is" : "are"} {finished ? "still " : ""}ready to review.</p>
            <Front settings={settings} change={change} />
            <button className="main" onClick={begin}>{finished ? "Review more" : "Start"}</button>
            <p className="keys soft">On a keyboard, Space shows the answer, and 1, 2 and 3 stand for Forgot, Hard and Knew it.</p>
          </>
        ) : (
          <p className="lead">Nothing else is due. The next word comes back {inDays(next)}.</p>
        )}
      </main>
    );
  }

  const inside = settings.front === "sentence";
  return (
    <main className="screen review">
      <div className="bar">
        <button className="quiet" onClick={() => setRound(undefined)}>Stop</button>
        <span className="soft" role="status">{count(round.ids.length, "word")} left</span>
        <button className="switch" role="switch" aria-checked={settings.tashkil} onClick={() => change({ tashkil: !settings.tashkil })}>
          <span>Tashkil</span>
          <i aria-hidden="true" />
        </button>
      </div>
      <div className="face">
        {inside && !open && <Sentence tokens={w.sentence} hit={w.hit} tashkil={settings.tashkil} />}
        {(!inside || open) && <strong lang="ar" dir="rtl" className="ar">{open || settings.tashkil ? w.token[2] : w.token[1]}</strong>}
      </div>
      {open && (
        <div className="answer" ref={answer} tabIndex={-1} aria-label="Answer">
          <WordDetails token={w.token} entry={w.entry} here={false} />
          <Sentence tokens={w.sentence} hit={w.hit} tashkil />
          <p className="soft from">From <bdi>{w.book}</bdi></p>
        </div>
      )}
      <div className="grades">
        {failed && <p role="alert" className="error">Your answer couldn't be saved on this device. Try again.</p>}
        {!open ? (
          <button className="main" onClick={() => setOpen(true)}>Show answer</button>
        ) : (
          GRADES.map(([g, name]) => (
            <button key={g} className="line" onClick={() => void grade(g)}>
              {name}
              <small>{g === "forgot" ? "again today" : inDays(nextInterval(w, g, day))}</small>
            </button>
          ))
        )}
      </div>
    </main>
  );
}

function Front({ settings, change }: Pick<Props, "settings" | "change">) {
  return (
    <fieldset className="choice">
      <legend>Show each word</legend>
      {([["word", "On its own"], ["sentence", "In its sentence"]] as const).map(([v, name]) => (
        <label key={v}>
          <input type="radio" name="front" checked={settings.front === v} onChange={() => change({ front: v })} />
          <span>{name}</span>
        </label>
      ))}
    </fieldset>
  );
}

