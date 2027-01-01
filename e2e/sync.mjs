// Signs in with Google and syncs, on a phone and a computer. Google and Supabase are played by this file, so no account is needed.
// Usage: VITE_SUPABASE_URL=https://sync.test VITE_SUPABASE_ANON_KEY=test npm run build, then: node e2e/sync.mjs [folder for screenshots]
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { still, wordAt } from "./start.mjs";

const shots = process.argv[2], port = 4190;
const app = process.env.APP ?? `http://localhost:${port}/`;
const server = process.env.APP ? undefined : spawn("npx", ["vite", "preview", "--port", String(port), "--strictPort"], { stdio: "pipe", detached: true });
if (server) await new Promise((ok) => server.stdout.on("data", (d) => String(d).includes(String(port)) && ok()));
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome" });
let failed = 0;
const check = (name, ok, info = "") => { console.log(ok ? "ok  " : "FAIL", name, ok ? "" : info); failed += !ok; };

const items = new Map();
let rev = 0, down = false;
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const user = { id: "00000000-0000-0000-0000-000000000001", aud: "authenticated", role: "authenticated", email: "reader@example.com", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
const session = () => ({ access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })}.x`, refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user });

async function cloud(route) {
  const req = route.request(), url = new URL(req.url());
  const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" };
  const json = (body, status = 200) => route.fulfill({ status, headers, contentType: "application/json", body: JSON.stringify(body) });
  if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
  if (url.pathname.endsWith("/authorize")) {
    check("Google is asked", url.searchParams.get("provider") === "google" && url.searchParams.get("redirect_to") === app, url.search);
    return route.fulfill({ status: 302, headers: { location: `${app}?code=abc` } });
  }
  if (url.pathname.endsWith("/token")) return json(session());
  if (url.pathname.endsWith("/user")) return json(user);
  if (url.pathname.endsWith("/logout")) return route.fulfill({ status: 204, headers });
  if (down) return json({ message: "down" }, 503);
  if (url.pathname.endsWith("/items")) {
    const after = Number(url.searchParams.get("rev").slice(3));
    return json([...items].filter(([, i]) => i.rev > after).sort((a, b) => a[1].rev - b[1].rev).map(([key, i]) => ({ key, rev: i.rev, size: i.data?.length ?? 0 })));
  }
  if (url.pathname.endsWith("/get_items")) return json(req.postDataJSON().keys.filter((k) => items.has(k)).map((k) => ({ item_key: k, item_rev: items.get(k).rev, item_data: items.get(k).data })));
  if (url.pathname.endsWith("/push_items")) {
    return json(req.postDataJSON().changes.map(({ key, data, was }) => {
      if ((items.get(key)?.rev ?? 0) !== was) return { item_key: key, new_rev: null };
      items.set(key, { data, rev: ++rev });
      return { item_key: key, new_rev: rev };
    }));
  }
  if (url.pathname.endsWith("/delete_me")) { items.clear(); return json(null); }
  return json({}, 404);
}

const errors = [];
async function device(options) {
  const ctx = await browser.newContext(options);
  await ctx.route(/\/(auth|rest)\/v1\//, cloud);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && !m.text().includes("503") && errors.push(m.text()));
  await page.goto(app);
  return page;
}
const seen = (at) => at.first().waitFor({ timeout: 10000 }).then(() => true, () => false);
const button = (page, name) => page.getByRole("button", { name, exact: true });
const settings = (page) => page.getByRole("link", { name: "Settings", exact: true }).click();
const upToDate = (page) => page.getByText(/^Up to date/).waitFor({ timeout: 15000 });
async function signIn(page) {
  await settings(page);
  await button(page, "Sign in with Google").click();
  await page.locator("main .email").waitFor({ timeout: 15000 });
  await upToDate(page);
}
const syncNow = async (page) => {
  await page.evaluate(() => (location.hash = "#/settings"));
  await button(page, "Sync now").click();
  await page.waitForTimeout(300);
  await upToDate(page);
};
const openBook = async (page, title) => {
  await page.evaluate(() => (location.hash = "#/"));
  await page.getByText(title).first().click();
};

try {
  const phone = await device({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  check("phone: the first screen offers to sign in", await seen(phone.getByText("Already use MSA Muscle?")));
  await phone.getByText("Paste a text").click();
  await phone.locator("textarea").fill("قَالَ الرَّجُلُ كَلِمَةً. ثُمَّ قَالَ أُخْرَى.");
  await button(phone, "Start reading").click();
  await phone.locator(".title-page").waitFor();
  await button(phone, "Contents").click();
  await phone.locator(".contents .toc button").first().click();
  await wordAt(phone, "0,0,1").waitFor({ timeout: 90000 });
  await still(phone);
  await wordAt(phone, "0,0,1").click();
  await button(phone, "Save").click();
  await button(phone, "Saved").waitFor();
  await phone.waitForTimeout(500);
  await phone.goto(app);
  await button(phone, "Sign in").click();
  check("phone: the sign-in at the top opens", await phone.locator("dialog[open] .google").isVisible());
  await phone.locator("dialog[open]").getByRole("button", { name: "Close" }).click();
  await button(phone, "Not now").click();
  await phone.goto(app);
  await button(phone, "Sign in").waitFor();
  check("phone: the card stays away after Not now", !(await phone.locator(".invite").count()));
  await settings(phone);
  if (shots) await phone.screenshot({ path: `${shots}/phone-signed-out.png` });
  await signIn(phone);
  check("phone: the address is clean after signing in", phone.url() === `${app}#/settings`, phone.url());
  if (shots) await phone.screenshot({ path: `${shots}/phone-signed-in.png` });
  await phone.evaluate(() => (location.hash = "#/"));
  check("phone: home shows that you are signed in and synced", await seen(phone.locator('main .account[aria-label="Your account, Synced"]')));
  const keys = [...items.keys()].map((k) => k.split(":")[0]);
  check("the account has the book, its text, the place and the word", ["book", "part", "place", "word"].every((k) => keys.includes(k)), keys.join());

  const computer = await device({ viewport: { width: 1280, height: 800 }, colorScheme: "dark" });
  await settings(computer);
  if (shots) await computer.screenshot({ path: `${shots}/computer-signed-out.png` });
  await signIn(computer);
  check("computer: the side menu shows the account", await seen(computer.locator(".side .who").getByText("Synced")));
  const title = await phone.evaluate(async () => new Promise((ok) => { const r = indexedDB.open("msa-muscle-2"); r.onsuccess = () => { r.result.transaction("books").objectStore("books").getAll().onsuccess = (e) => ok(e.target.result[0].title); }; }));
  await openBook(computer, title);
  await wordAt(computer, "0,0,1").waitFor();
  check("computer: the book opens with its text", (await wordAt(computer, "0,0,1").innerText()).length > 2);
  await still(computer);
  await button(computer, "Bookmark this page").or(computer.locator(".ribbon")).first().click();
  await computer.waitForTimeout(400);
  await computer.evaluate(() => (location.hash = "#/words"));
  check("computer: the word is there", await computer.locator("main [lang=ar]").count() > 0);
  await syncNow(computer);
  await syncNow(phone);
  check("the phone gets the bookmark", await phone.evaluate(() => new Promise((ok) => { const r = indexedDB.open("msa-muscle-2"); r.onsuccess = () => { r.result.transaction("kv").objectStore("kv").getAll(IDBKeyRange.bound("marks:", "marks:\uffff")).onsuccess = (e) => ok(e.target.result[0]?.length === 1); }; })));

  down = true;
  await button(phone, "Sync now").click();
  await phone.getByText("couldn't be reached").waitFor();
  check("phone: it says when the account can't be reached", true);
  down = false;

  // still signed in after opening again, and out after signing out, with the book still here
  await phone.goto(app);
  await settings(phone);
  await upToDate(phone);
  check("phone: still signed in", await phone.locator("main .email").isVisible());
  await button(phone, "Sign out").click();
  await button(phone, "Sign in with Google").waitFor();
  await phone.evaluate(() => (location.hash = "#/"));
  check("phone: the book stays after signing out", await seen(phone.getByText(title)));

  await button(computer, "Delete account").click();
  await button(computer, "Delete my account").click();
  await button(computer, "Sign in with Google").waitFor();
  check("computer: the account is deleted, the book stays", items.size === 0);
  await computer.evaluate(() => (location.hash = "#/"));
  check("computer: the book is still here", await seen(computer.getByText(title)));
  for (const p of [phone, computer]) check("nothing runs off the side", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  check("no errors", !errors.length, errors.join(" | "));
} catch (e) {
  check("the test ran to its end", false, e.message);
} finally {
  await browser.close();
  if (server) process.kill(-server.pid);
}
process.exit(failed ? 1 : 0);
