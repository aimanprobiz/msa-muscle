import { useSyncExternalStore } from "react";
import type { Entry, Token } from "./book";
import { listWords, saveWord } from "./store";

/** The words you chose to save, and when each one comes back. */

export type Grade = "forgot" | "hard" | "knew";

export interface Saved {
  id: string;
  token: Token;
  entry?: Entry;
  /** the sentence it was saved from, and the word's position in it */
  sentence: Token[];
  hit: number;
  book: string;
  added: number;
  /** the last change, so that two copies can be merged */
  updated: number;
  /** removed, but kept so that you can undo it and other copies learn of it */
  gone?: boolean;
  /** the day it comes back, counted in days */
  due: number;
  /** days between the last review and the next one; 0 for a word not learned yet */
  interval: number;
  ease: number;
  log: [day: number, grade: Grade][];
}

/** The day on this device's clock, as a running number. */
export const today = (now = new Date()) => Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / 86_400_000);

const VERBS = ["past", "present", "command"];

/** Two forms of one verb, or one noun with other endings, are the same word to learn. */
export function wordId(token: Token, entry?: Entry): string {
  if (!entry?.lemma) return token[2];
  return [entry.lemma, VERBS.includes(entry.kind ?? "") ? "verb" : (entry.kind ?? ""), entry.form ?? ""].join("|");
}

const STOP = /[.!؟?؛:«»\n]/;
const AROUND = 9;

/** The sentence around a word, cut to a readable length. */
export function sentenceAt(tokens: Token[], at: number): { sentence: Token[]; hit: number } {
  let from = at, to = at + 1;
  while (from > 0 && at - from < AROUND && !(STOP.test(tokens[from][0]) && at - from >= 2)) from--;
  while (to < tokens.length && to - at < AROUND && !(STOP.test(tokens[to][0]) && to - at >= 3)) to++;
  // Cut in the middle of a long sentence, it reads better from comma to comma.
  const comma = (i: number) => tokens[i][0].includes("،");
  if (to < tokens.length && !/[.!؟?\n]/.test(tokens[to][0])) for (let i = to; i - at >= 3; i--) if (comma(i)) { to = i; break; }
  if (from > 0 && !STOP.test(tokens[from][0])) for (let i = from; at - i >= 2; i++) if (comma(i)) { from = i; break; }
  const sentence = tokens.slice(from, to).map((t, i): Token => [i ? t[0] : "", t[1], t[2], -1]);
  return { sentence, hit: at - from };
}

export function newWord(tokens: Token[], at: number, entry: Entry | undefined, book: string, now = Date.now()): Saved {
  const token = tokens[at];
  return {
    id: wordId(token, entry), token: ["", token[1], token[2], -1, token[4]], entry, ...sentenceAt(tokens, at), book,
    added: now, updated: now, due: today(new Date(now)), interval: 0, ease: 2.5, log: [],
  };
}

/** Days until the word comes back. 0 means again in this session. */
export function nextInterval(w: Saved, grade: Grade, day: number): number {
  if (grade === "forgot") return 0;
  const last = w.log[w.log.length - 1];
  if (last?.[0] === day && last[1] === "forgot") return 1; // it has only just come back to you
  if (!w.interval) return grade === "hard" ? 1 : 3;
  return Math.min(365, Math.max(w.interval + 1, Math.round(w.interval * (grade === "hard" ? 1.3 : w.ease))));
}

export function graded(w: Saved, grade: Grade, day: number, now = Date.now()): Saved {
  const interval = nextInterval(w, grade, day);
  const lapse = grade === "forgot" && w.interval > 0;
  return { ...w, interval, due: day + interval, ease: lapse ? Math.max(1.3, w.ease - 0.15) : w.ease, updated: now, log: [...w.log, [day, grade]] };
}

export type Level = "new" | "learning" | "known";
/** Not reviewed yet, on its way, or known for three weeks and more. */
export const levelOf = (w: Saved): Level => (!w.log.length ? "new" : w.interval >= 21 ? "known" : "learning");

/** The words to review, the longest waiting first. */
export const dueWords = (words: Saved[], day: number) => words.filter((w) => !w.gone && w.due <= day).sort((a, b) => a.due - b.due || a.added - b.added);

// ---------- kept on the device ----------

let words: Saved[] = [];
const listeners = new Set<() => void>();
const byNewest = (a: Saved, b: Saved) => b.added - a.added;

function show(next: Saved[]) {
  words = next.sort(byNewest);
  listeners.forEach((l) => l());
}

export const loadWords = async () => show(await listWords());

export const useWords = () =>
  useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), () => words);

/** Stores the word first, so that the screen never shows as saved what is not. */
export async function keep(w: Saved) {
  await saveWord(w);
  show([...words.filter((x) => x.id !== w.id), w]);
}

export const setGone = (w: Saved, gone: boolean) => setAllGone([w], gone);

/** Deletes words, or brings them back. What couldn't be stored stays as it was. */
export async function setAllGone(list: Saved[], gone: boolean) {
  const next = list.map((w): Saved => ({ ...w, gone, updated: Date.now() }));
  const stored = await Promise.allSettled(next.map(saveWord));
  const done = new Map(next.filter((_, i) => stored[i].status === "fulfilled").map((w) => [w.id, w]));
  show(words.map((w) => done.get(w.id) ?? w));
  if (done.size < next.length) throw new Error("Some words couldn't be stored");
}

// ---------- backup ----------

export const backupOf = (list: Saved[]) => JSON.stringify({ format: "msa-muscle-words", version: 1, words: list });

export function parseBackup(text: string): Saved[] {
  let data: { format?: string; version?: number; words?: unknown } | null = null;
  try {
    data = JSON.parse(text);
  } catch { /* handled below */ }
  if (data?.format !== "msa-muscle-words" || !Array.isArray(data.words)) throw new Error("This file isn't a backup of your words. Choose the file you saved from this page.");
  if (data.version !== 1) throw new Error("This backup comes from a newer version of the app. Reload the app, then try again.");
  const ok = (w: Partial<Saved> | null) =>
    typeof w?.id === "string" && Array.isArray(w.token) && Array.isArray(w.sentence) && Array.isArray(w.log) &&
    [w.hit, w.added, w.updated, w.due, w.interval, w.ease].every((n) => typeof n === "number" && Number.isFinite(n));
  if (!data.words.every(ok)) throw new Error("This backup is damaged, so nothing was changed.");
  return data.words as Saved[];
}

/** Adds the words of a backup. For a word that both have, the later change wins. Returns how many changed. */
export async function restore(list: Saved[]): Promise<number> {
  let changed = 0;
  for (const w of list) {
    const mine = words.find((x) => x.id === w.id);
    if (mine && mine.updated >= w.updated) continue;
    await keep(w);
    changed++;
  }
  return changed;
}
