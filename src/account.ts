import type { SupabaseClient } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { onChange } from "./store";
import { leave, OtherAccount, sync, type Cloud, type Progress } from "./sync";

/** Signing in with Google, and when to sync. Without an account the app works as before, and nothing here is loaded. */

const URL_ = import.meta.env.VITE_SUPABASE_URL, KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const canSync = !!URL_ && !!KEY;

export interface AccountState {
  email?: string;
  /** still finding out whether you are signed in */
  opening?: boolean;
  busy?: boolean;
  progress?: Progress;
  /** when the last sync ended well */
  last?: number;
  error?: string;
  /** this device has the books of another account */
  other?: boolean;
}

let state: AccountState = {};
const seeing = new Set<() => void>();
const set = (patch: Partial<AccountState>) => {
  state = { ...state, ...patch };
  seeing.forEach((f) => f());
};
export const useAccount = () => useSyncExternalStore((f) => (seeing.add(f), () => void seeing.delete(f)), () => state);

type Heard = (keys: Set<string>) => void;
const hearing = new Set<Heard>();
/** Tells what sync changed on this device. */
export const onSynced = (f: Heard) => (hearing.add(f), () => void hearing.delete(f));
const tabs = typeof BroadcastChannel === "undefined" ? undefined : new BroadcastChannel("msa-sync");
tabs?.addEventListener("message", (e: MessageEvent<string[]>) => hearing.forEach((f) => f(new Set(e.data))));

const FLAG = "msa-signed-in"; // whether to load the sign-in at the start
let client: Promise<SupabaseClient> | undefined;
let user: string | undefined;

function connect() {
  client ??= import("@supabase/supabase-js").then(({ createClient }) => {
    const c = createClient(URL_!, KEY!, { auth: { flowType: "pkce" } });
    c.auth.onAuthStateChange((_, session) => {
      const next = session?.user.id;
      if (next === user) return;
      user = next;
      if (next) localStorage.setItem(FLAG, "1");
      else localStorage.removeItem(FLAG);
      set({ email: next && (session?.user.email ?? "your Google account"), error: undefined, other: false, last: undefined });
      if (next) setTimeout(() => void syncNow()); // not inside this call: the client is still busy
    });
    return c;
  });
  client.catch(() => (client = undefined));
  return client;
}

const PAGE = 1000;
function cloudOf(c: SupabaseClient): Cloud {
  const ok = <T>({ data, error }: { data: T | null; error: { message: string } | null }): T => {
    if (error) throw new Error(error.message);
    return data!;
  };
  return {
    async list(after) {
      const all: { key: string; rev: number; size: number }[] = [];
      for (;;) {
        const some = ok(await c.from("items").select("key,rev,size").gt("rev", all.length ? all[all.length - 1].rev : after).order("rev").limit(PAGE));
        all.push(...some);
        if (!some.length) return all;
      }
    },
    get: async (keys) => ok<{ item_key: string; item_rev: number; item_data: string | null }[]>(await c.rpc("get_items", { keys })).map((r) => ({ key: r.item_key, rev: r.item_rev, data: r.item_data })),
    push: async (changes) => ok<{ item_key: string; new_rev: number | null }[]>(await c.rpc("push_items", { changes })).map((r) => ({ key: r.item_key, rev: r.new_rev })),
  };
}

let running = false, again = false, timer: ReturnType<typeof setTimeout> | undefined;
const later = (ms: number) => {
  clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), ms);
};

export async function syncNow(take = false): Promise<void> {
  if (!user || (state.other && !take)) return;
  if (running) return void (again = true);
  running = true;
  clearTimeout(timer);
  const me = user;
  set({ busy: true, progress: undefined, error: undefined, other: false });
  try {
    const c = await connect();
    const round = async () => {
      const changed = await sync(cloudOf(c), me, { take, progress: (progress) => set({ progress }) });
      if (!changed.size) return;
      hearing.forEach((f) => f(changed));
      tabs?.postMessage([...changed]);
    };
    // one tab at a time
    await (navigator.locks ? navigator.locks.request("msa-sync", round) : round());
    if (user === me) set({ last: Date.now() });
  } catch (e) {
    if (user !== me) { /* signed out meanwhile */ }
    else if (e instanceof OtherAccount) set({ other: true });
    else {
      const full = e instanceof Error && e.message === "full";
      set({ error: full ? "Your account is full. Remove a book you no longer need, and it goes on." : navigator.onLine === false ? "You're offline. It goes on when you're back online." : "The account couldn't be reached. The app tries again by itself." });
      if (!full) later(60_000);
    }
  } finally {
    running = false;
    set({ busy: false, progress: undefined });
    if (again) {
      again = false;
      later(1000);
    }
  }
}

/** Called once, when the app has opened. */
export function startAccount() {
  if (!canSync) return;
  const back = new URLSearchParams(location.search);
  const returning = back.has("code") || back.has("error");
  if (returning) location.replace("#/settings");
  onChange(() => user && later(5000));
  document.addEventListener("visibilitychange", () => void syncNow()); // also when you leave, so that the next device has it
  window.addEventListener("online", () => void syncNow());
  if (!returning && !localStorage.getItem(FLAG)) return;
  set({ opening: true });
  connect().then((c) => c.auth.getSession()).then(({ data }) => {
    if (returning && !data.session) set({ error: "Signing in didn't work. Please try again." });
  }).catch(() => set({ error: "The account couldn't be reached." })).finally(() => {
    set({ opening: false });
    if (returning) history.replaceState(null, "", location.pathname + location.hash);
  });
}

export async function signIn() {
  set({ error: undefined, opening: true });
  try {
    const { error } = await (await connect()).auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}/`, queryParams: { prompt: "select_account" } } });
    if (error) throw error;
  } catch {
    set({ error: "Google couldn't be reached. Check your connection and try again.", opening: false });
  }
}

/** Everything stays on this device. What wasn't sent yet goes when you sign in again. */
export async function signOut() {
  await (await connect()).auth.signOut({ scope: "local" });
}

/** Deletes the account and everything in it. This device keeps its books. */
export async function deleteAccount() {
  const c = await connect();
  const { error } = await c.rpc("delete_me");
  if (error) throw new Error(error.message);
  user = undefined;
  await c.auth.signOut({ scope: "local" }).catch(() => {});
  localStorage.removeItem(FLAG);
  set({ email: undefined, last: undefined, error: undefined, other: false });
  await leave();
}
