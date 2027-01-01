import { PGlite } from "@electric-sql/pglite";
import "fake-indexeddb/auto";
import { beforeEach, expect, test, vi } from "vitest";
import schema from "../supabase/schema.sql?raw";
import type { Book, Token } from "./book";
import type { Mark } from "./store";
import type { Cloud } from "./sync";

/** The real tables in a real Postgres, with stand-ins for what Supabase adds. */
let db: PGlite;
const ME = "00000000-0000-0000-0000-000000000001", OTHER = "00000000-0000-0000-0000-000000000002";
beforeEach(async () => {
  db = new PGlite();
  await db.exec(`create schema auth; create table auth.users(id uuid primary key);
    insert into auth.users values ('${ME}'), ('${OTHER}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.me', true), '')::uuid $$;
    create role anon; create role authenticated; grant usage on schema auth, public to anon, authenticated;`);
  await db.exec(schema);
});
const as = <T>(who: string, role: string, sql: string, args: unknown[] = []) =>
  db.transaction(async (tx) => {
    await tx.query("select set_config('test.me', $1, true)", [who]);
    await tx.exec(`set local role ${role}`);
    return (await tx.query<T>(sql, args)).rows;
  });
const cloudOf = (who: string): Cloud => ({
  list: async (after) => (await as<{ key: string; rev: number; size: number }>(who, "authenticated", "select key, rev, size from public.items where rev > $1 order by rev", [after])).map((r) => ({ ...r, rev: Number(r.rev) })),
  get: async (keys) => (await as<{ item_key: string; item_rev: number; item_data: string | null }>(who, "authenticated", "select * from public.get_items($1)", [keys])).map((r) => ({ key: r.item_key, rev: Number(r.item_rev), data: r.item_data })),
  push: async (c) => (await as<{ item_key: string; new_rev: number | null }>(who, "authenticated", "select * from public.push_items($1::jsonb)", [JSON.stringify(c)])).map((r) => ({ key: r.item_key, rev: r.new_rev === null ? null : Number(r.new_rev) })),
});

/** A phone or computer of its own. */
async function device(who = ME) {
  globalThis.indexedDB = new IDBFactory();
  vi.resetModules();
  const store = await import("./store");
  const s = await import("./sync");
  const saved = await import("./saved");
  await store.keysOf("x"); // opens this device's own database
  const cloud = cloudOf(who);
  return { ...store, ...saved, leave: s.leave, cloud, sync: (o = {}) => s.sync(cloud, who, o) };
}

const token: Token = ["", "كتاب", "كِتَابٌ", 0];
const file = (id: string, title = id): Book => ({ format: "msa-muscle-book", version: 1, id, title, entries: [{ gloss: "book" }], chapters: [{ title: "باب", paras: [[token, token]] }] });
const mark = (word: number): Mark => ({ chapter: 0, para: 0, word, text: "كتاب", at: word + 1 });

test("a second device gets the books, words, place, bookmarks and settings", async () => {
  const a = await device();
  await a.saveBook(file("a"));
  await a.savePlace("a", { chapter: 0, para: 0, word: 1 });
  await a.saveMarks("a", [mark(1)]);
  await a.keep(a.newWord([token], 0, { gloss: "book" }, "a"));
  await a.saveSettings({ ...a.defaults, size: 40 });
  await a.sync();
  expect(await a.keysOf("dirty:")).toEqual([]);

  const b = await device();
  expect((await b.sync()).size).toBe(6);
  expect((await b.listBooks()).map((x) => x.id)).toEqual(["a"]);
  expect((await b.loadPart("a", 0))!.paras).toEqual([[token, token]]);
  expect((await b.loadPlace("a"))!.word).toBe(1);
  expect(await b.loadMarks("a")).toEqual([mark(1)]);
  expect(await b.listWords()).toHaveLength(1);
  expect((await b.loadSettings()).size).toBe(40);
  // nothing more to do on either side
  expect((await b.sync()).size).toBe(0);
  expect((await a.sync()).size).toBe(0);
});

test("changes on two devices are joined", async () => {
  const a = await device(), w = a.newWord([token], 0, { gloss: "book" }, "a", 1000);
  await a.saveBook(file("a"));
  await a.saveMarks("a", [mark(0), mark(1)]);
  await a.keep(w);
  await a.sync();
  const b = await device();
  await b.sync();

  await a.saveMarks("a", [mark(1), mark(2)]); // removed 0, added 2
  await a.saveFixes("a", { x: { was: "a", word: "b", at: 1 } as never });
  await a.saveEdits("a", { "0,0,0,1": { text: "a", at: 1 } });
  await a.keep({ ...w, interval: 3, updated: 2000 });
  await a.savePlaceAsIs("a", { chapter: 0, para: 0, word: 0, at: 5 });
  await b.saveMarks("a", [mark(0), mark(1), mark(3)]); // added 3
  await b.saveFixes("a", { y: { was: "a", word: "c", at: 2 } as never });
  await b.saveEdits("a", { "0,1,0,1": { text: "b", at: 2 } });
  await b.keep({ ...w, interval: 9, updated: 3000 });
  await b.savePlaceAsIs("a", { chapter: 0, para: 0, word: 1, at: 9 });
  await a.sync();
  await b.sync();
  await a.sync();
  for (const d of [a, b]) {
    expect((await d.loadMarks("a")).map((m) => m.word)).toEqual([1, 2, 3]);
    expect(Object.keys(await d.loadFixes("a")).sort()).toEqual(["x", "y"]);
    expect(Object.keys(await d.loadEdits("a")).sort()).toEqual(["0,0,0,1", "0,1,0,1"]);
    expect((await d.listWords())[0].interval).toBe(9);
    expect((await d.loadPlace("a"))!.word).toBe(1);
    expect(await d.keysOf("dirty:")).toEqual([]);
  }
});

test("a removed book goes everywhere, and one that is added again stays", async () => {
  const a = await device();
  await a.saveBook(file("a"));
  await a.saveBook(file("b"));
  await a.sync();
  const b = await device();
  await b.sync();
  await a.removeBook("a");
  await a.removeBook("b");
  await a.sync();
  await b.savePlace("a", { chapter: 0, para: 0 }); // read a little, before it heard
  await b.saveBook(file("b", "again"));
  await b.sync();
  await a.sync();
  for (const d of [a, b]) {
    expect((await d.listBooks()).map((x) => x.title)).toEqual(["again"]);
    expect(await d.keysOf("part:a:")).toEqual([]);
    expect(await d.keysOf("place:a")).toEqual([]);
    expect(await d.loadPart("b", 0)).toBeDefined();
    expect(await d.keysOf("dirty:")).toEqual([]);
  }
});

test("a device with books of its own joins an account, and nothing is lost", async () => {
  const a = await device();
  await a.saveBook(file("a"));
  await a.saveSettings({ ...a.defaults, size: 40 });
  await a.sync();
  const b = await device();
  await b.saveBook(file("mine"));
  await b.saveSettings({ ...b.defaults, size: 24 });
  await b.sync();
  await a.sync();
  for (const d of [a, b]) {
    expect((await d.listBooks()).map((x) => x.id)).toEqual(["a", "mine"]);
    expect((await d.loadSettings()).size).toBe(40);
  }
});

test("a change made while sending is sent later", async () => {
  const a = await device();
  await a.saveBook(file("a"));
  const push = a.cloud.push;
  let once = true;
  a.cloud.push = async (c) => {
    const r = await push(c);
    if (once) {
      once = false;
      await a.saveMarks("a", [mark(4)]);
      await a.saveBook(file("a", "new title"));
    }
    return r;
  };
  await a.sync();
  const b = await device();
  await b.sync();
  expect((await b.listBooks())[0].title).toBe("new title");
  expect(await b.loadMarks("a")).toEqual([mark(4)]);
});

test("a lost connection loses nothing", async () => {
  const a = await device();
  await a.saveBook(file("a"));
  const push = a.cloud.push;
  a.cloud.push = async (c) => { await push(c); throw new Error("offline"); }; // it arrived, but the answer didn't
  await expect(a.sync()).rejects.toThrow("offline");
  a.cloud.push = push;
  await a.sync();
  expect(await a.keysOf("dirty:")).toEqual([]);
  expect((await a.listBooks()).map((x) => x.id)).toEqual(["a"]);
});

test("another account doesn't get this device's books without a yes", async () => {
  const a = await device();
  await a.saveBook(file("a"));
  await a.sync();
  const other = cloudOf(OTHER);
  const { sync } = await import("./sync");
  await expect(sync(other, OTHER)).rejects.toThrow();
  expect(await other.list(0)).toEqual([]);
  await sync(other, OTHER, { take: true });
  expect((await other.list(0)).length).toBe(2);
});

test("nobody can read or change what belongs to somebody else", async () => {
  await cloudOf(ME).push([{ key: "word:x", data: "abc", was: 0 }]);
  expect(await cloudOf(OTHER).list(0)).toEqual([]);
  expect(await cloudOf(OTHER).get(["word:x"])).toEqual([]);
  await expect(as(OTHER, "authenticated", "update public.items set data = 'z'")).rejects.toThrow("permission denied");
  await expect(as(OTHER, "authenticated", `insert into public.items(user_id, key, rev) values ('${ME}', 'word:y', 1)`)).rejects.toThrow("permission denied");
  await expect(as("", "anon", "select * from public.items")).rejects.toThrow("permission denied");
  await expect(as("", "anon", "select * from public.push_items('[]')")).rejects.toThrow("permission denied");
  await expect(as("", "authenticated", "select * from public.push_items('[]')")).rejects.toThrow("not signed in");
  await as(OTHER, "authenticated", "select public.delete_me()");
  expect(await cloudOf(ME).list(0)).toHaveLength(1);
  await as(ME, "authenticated", "select public.delete_me()");
  expect((await db.query("select * from public.items")).rows).toEqual([]);
});
