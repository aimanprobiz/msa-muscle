import { fits, type Book, type Part } from "./book";
import type { Edits } from "./edits";
import type { Fixes } from "./fixes";
import { inOrder, markId } from "./marks";
import type { Saved } from "./saved";
import { keysOf, read, settleOne, synced, write, type Mark, type Place } from "./store";

/**
 * Keeps a device and an account the same. The device is changed first, and the account is told later.
 * Every item in the account has a version. A change is only taken when it was made from the newest one,
 * so this first fetches what is new, joins it with what changed here, and then sends.
 */

export interface Cloud {
  /** what changed after this version, oldest first */
  list(after: number): Promise<{ key: string; rev: number; size: number }[]>;
  get(keys: string[]): Promise<{ key: string; rev: number; data: string | null }[]>;
  /** answers with the new version, or null when somebody else was first */
  push(changes: { key: string; data: string | null; was: number }[]): Promise<{ key: string; rev: number | null }[]>;
}

interface State {
  user: string;
  /** everything up to this version is here */
  at: number;
}

/** The device was last used with another account. */
export class OtherAccount extends Error {}

export async function pack(value: unknown): Promise<string> {
  const zipped = new Uint8Array(await new Response(new Blob([JSON.stringify(value)]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
  let s = "";
  for (let i = 0; i < zipped.length; i += 0x8000) s += String.fromCharCode(...zipped.subarray(i, i + 0x8000));
  return btoa(s);
}
export async function unpack(data: string): Promise<unknown> {
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).json();
}

const kindOf = (key: string) => key.split(":")[0];
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** A list that changed on both sides: what either added is in, and what either removed is out. */
function joined<T>(mine: Record<string, T>, theirs: Record<string, T>, base: Record<string, T>, at: (x: T) => number): Record<string, T> {
  const out: Record<string, T> = {};
  for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
    const [m, t, b] = [mine[k], theirs[k], base[k]];
    if (m && t) out[k] = at(m) > at(t) ? m : t;
    else if (m && (!b || at(m) > at(b))) out[k] = m;
    else if (t && (!b || at(t) > at(b))) out[k] = t;
  }
  return out;
}

const byMark = (marks: Mark[] = []) => Object.fromEntries(marks.map((m) => [markId(m), m]));

/** One item that was changed here and in the account. */
export function merge(key: string, mine: unknown, theirs: unknown, base: unknown, first: boolean): unknown {
  if (mine === undefined) return mine; // removed here
  const kind = kindOf(key);
  if (kind === "marks") return inOrder(Object.values(joined(byMark(mine as Mark[]), byMark(theirs as Mark[]), byMark(base as Mark[]), (m) => m.at)));
  if (kind === "fixes") return joined(mine as Fixes, (theirs ?? {}) as Fixes, (base ?? {}) as Fixes, (f) => f.at);
  if (kind === "edits") return joined(mine as Edits, (theirs ?? {}) as Edits, (base ?? {}) as Edits, (e) => e.at);
  if (theirs === undefined) return mine;
  if (kind === "word") return (mine as Saved).updated > (theirs as Saved).updated ? mine : theirs;
  if (kind === "place") return ((mine as Place).at ?? 0) > ((theirs as Place).at ?? 0) ? mine : theirs;
  if (kind === "settings") return first ? theirs : mine;
  if (kind === "part") {
    const [m, t] = [mine as Part, theirs as Part];
    if (!t.paras) return m.paras && same(m.raw, t.raw) ? m : t;
    return m.english && !t.english && m.paras && fits(m.paras, t.paras.map((p) => p.length)) ? m : t;
  }
  const [m, t] = [mine as Book, theirs as Book];
  const english = (b: Book) => b.chapters.filter((c) => c.titleEn).length;
  return english(m) > english(t) && same(m.chapters.map((c) => [c.title, c.words]), t.chapters.map((c) => [c.title, c.words])) ? m : t;
}

const BATCH = 4_000_000;
function* batches<T>(list: T[], size: (x: T) => number, most: number): Generator<T[]> {
  let now: T[] = [], sum = 0;
  for (const x of list) {
    if (now.length && (sum + size(x) > BATCH || now.length >= most)) {
      yield now;
      [now, sum] = [[], 0];
    }
    now.push(x);
    sum += size(x);
  }
  if (now.length) yield now;
}

/** The book that something stored belongs to. */
export const bookOf = (key: string) => (kindOf(key) === "part" ? key.slice(5, key.lastIndexOf(":")) : key.slice(key.indexOf(":") + 1));
const ofBook = (key: string) => ["part", "place", "marks", "fixes", "edits"].includes(kindOf(key));

/** The names of everything here that belongs in the account. */
async function everything(): Promise<string[]> {
  const lists = await Promise.all(["book:", "part:", "word:", "place:", "marks:", "fixes:", "edits:", "settings"].map(keysOf));
  return lists.flat().filter(synced);
}

async function start(user: string, take: boolean): Promise<State> {
  const state = await read<State>("sync:state");
  if (state?.user === user) return state;
  if (state && !take) throw new OtherAccount();
  const old = (await Promise.all(["rev:", "base:", "dirty:"].map(keysOf))).flat();
  const fresh: State = { user, at: 0 };
  // nothing here is in the account yet, as far as this device knows
  await write([...old.map((k): [string, unknown] => [k, undefined]), ...(await everything()).map((k): [string, unknown] => [`dirty:${k}`, "first"]), ["sync:state", fresh]], true);
  return fresh;
}

/** Takes one item from the account. A change made here while it was on its way is joined in as well. */
async function take(key: string, rev: number, theirs: unknown): Promise<boolean> {
  for (;;) {
    const [mine, note, base, known] = await Promise.all([read(key), read<string>(`dirty:${key}`), read(`base:${key}`), read<number>(`rev:${key}`)]);
    if (known === rev) return false;
    let next = theirs, keep = false;
    if (note !== undefined && theirs === undefined && ofBook(key) && (await read(`book:${bookOf(key)}`)) === undefined) next = undefined; // its book was removed
    else if (note !== undefined) {
      next = merge(key, mine, theirs, base, known === undefined);
      keep = !same(next, theirs);
    }
    const more: [string, unknown][] = [[`rev:${key}`, rev]];
    if (["marks", "fixes", "edits"].includes(kindOf(key))) more.push([`base:${key}`, theirs]);
    if (await settleOne(key, note, { put: next }, keep, more)) return !same(mine, next);
  }
}

/** A book that was removed on another device goes here too, unless it was added again here. */
async function takeRemoval(key: string, rev: number): Promise<boolean> {
  const id = bookOf(key);
  if ((await read(`book:${id}`)) !== undefined && (await read(`dirty:${key}`)) !== undefined) {
    const parts = await keysOf(`part:${id}:`);
    const notes = await Promise.all(parts.map((p) => read(`dirty:${p}`)));
    if (notes.every((n) => n !== undefined)) {
      await write([[`rev:${key}`, rev]], true);
      return false;
    }
  }
  const mine = [...(await keysOf(`part:${id}:`)), ...(await keysOf(`rough:${id}:`)), `place:${id}`, `marks:${id}`, `fixes:${id}`, `edits:${id}`, `pages:${id}`, key];
  await write([...mine.flatMap((k): [string, unknown][] => [[k, undefined], [`dirty:${k}`, undefined], [`base:${k}`, undefined]]), [`rev:${key}`, rev]], true);
  return true;
}

export interface Progress {
  done: number;
  of: number;
}

/** One round with the account. Answers with what changed on this device. */
export async function sync(cloud: Cloud, user: string, { take: takeOver = false, progress }: { take?: boolean; progress?: (p: Progress) => void } = {}): Promise<Set<string>> {
  const state = await start(user, takeOver);
  const changed = new Set<string>();

  for (let round = 0; round < 6; round++) {
    // what is new in the account. A book comes after its text, so that it never opens half.
    const news = await cloud.list(state.at);
    const known = await Promise.all(news.map((n) => read<number>(`rev:${n.key}`)));
    const wanted = news.filter((n, i) => n.rev !== known[i]).sort((a, b) => order(a.key, !a.size) - order(b.key, !b.size));
    let done = 0;
    for (const batch of batches(wanted, (n) => n.size, 100)) {
      const got = new Map((await cloud.get(batch.map((b) => b.key))).map((g) => [g.key, g]));
      for (const { key } of batch) {
        const g = got.get(key);
        if (!g) continue;
        const removed = g.data === null;
        if (removed && kindOf(key) === "book" ? await takeRemoval(key, g.rev) : await take(key, g.rev, removed ? undefined : await unpack(g.data!))) changed.add(key);
        progress?.({ done: ++done, of: wanted.length });
      }
    }
    if (news.length) {
      state.at = Math.max(state.at, ...news.map((n) => n.rev));
      await write([["sync:state", { ...state }]], true);
    }

    // what is new here
    const dirty = (await keysOf("dirty:")).map((k) => k.slice(6));
    if (!dirty.length) break;
    const mine: { key: string; note: string | undefined; value: unknown; was: number }[] = [];
    for (const key of dirty) {
      const [note, was] = await Promise.all([read<string>(`dirty:${key}`), read<number>(`rev:${key}`)]);
      mine.push({ key, note, value: undefined, was: was ?? 0 });
    }
    const here = new Set(await everything());
    mine.sort((a, b) => order(a.key, !here.has(a.key)) - order(b.key, !here.has(b.key)));
    let refused = false, sent = 0;
    const send = async (batch: { item: (typeof mine)[number]; data: string | null }[]) => {
      const answers = new Map((await cloud.push(batch.map(({ item, data }) => ({ key: item.key, data, was: item.was })))).map((a) => [a.key, a.rev]));
      for (const { item } of batch) {
        const rev = answers.get(item.key);
        if (rev == null) refused = true;
        else {
          const more: [string, unknown][] = [[`rev:${item.key}`, rev]];
          if (["marks", "fixes", "edits"].includes(kindOf(item.key))) more.push([`base:${item.key}`, item.value]);
          // changed again meanwhile: the note stays, but the version is known
          if (!(await settleOne(item.key, item.note, undefined, false, more))) {
            await write(more, true);
            refused = true;
          }
        }
        progress?.({ done: ++sent, of: mine.length });
      }
    };
    let batch: { item: (typeof mine)[number]; data: string | null }[] = [], size = 0;
    for (const item of mine) {
      item.value = await read(item.key);
      if (item.value === undefined && !item.was) {
        await settleOne(item.key, item.note, undefined, false, []); // it never reached the account
        continue;
      }
      const data = item.value === undefined ? null : await pack(item.value);
      if (batch.length && (size + (data?.length ?? 0) > BATCH || batch.length >= 200)) {
        await send(batch);
        [batch, size] = [[], 0];
      }
      batch.push({ item, data });
      size += data?.length ?? 0;
    }
    if (batch.length) await send(batch);
    if (!refused) break;
  }
  return changed;
}

/** Text first, then its book. When a book is removed, it goes before its text. */
const order = (key: string, removed: boolean) => (kindOf(key) !== "book" ? 1 : removed ? 0 : 2);

/** Forget the account. Everything stays on this device. */
export async function leave(): Promise<void> {
  const old = (await Promise.all(["rev:", "base:", "dirty:", "sync:"].map(keysOf))).flat();
  await write(old.map((k) => [k, undefined]), true);
}
