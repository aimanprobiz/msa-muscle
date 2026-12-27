// Adds a PDF in the built app, and reads it. Usage: npm run build, then:
// node e2e/import.mjs text.pdf scan.pdf [folder for screenshots]
// With APP=https://... it tests that address instead of the local build.
import { spawn } from "node:child_process";
import { chromium } from "playwright-core";

const [pdf, scan, shots] = process.argv.slice(2);
const app = process.env.APP ?? "http://localhost:4182/";
const server = process.env.APP ? undefined : spawn("npx", ["vite", "preview", "--port", "4182", "--strictPort"], { stdio: "pipe", detached: true });
if (server) await new Promise((ok) => server.stdout.on("data", (d) => String(d).includes("4182") && ok()));
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome" });
let failed = 0;
const check = (name, ok, info = "") => { console.log(ok ? "ok  " : "FAIL", name, info); failed += !ok; };

async function visit(name, options) {
  const ctx = await browser.newContext(options);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && errors.push(m.text()));
  const shot = (n) => shots && page.screenshot({ path: `${shots}/${name}-${n}.png` });
  const add = (file) => page.setInputFiles('input[accept*="pdf"]', file);
  const start = page.getByRole("button", { name: "Start reading" });
  const wide = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

  await page.goto(app);
  await page.getByText("Add a PDF", { exact: true }).waitFor();
  await shot("shelf");
  await add(scan);
  await page.getByRole("alert").waitFor();
  check(`${name}: a scan is explained`, (await page.getByRole("alert").innerText()).includes("scan"));
  await page.getByText("Back to your books").click();

  let t = Date.now();
  await add(pdf);
  await start.waitFor({ timeout: 60000 });
  check(`${name}: the PDF's text is read`, /[\u0621-\u064a]{3}/.test(await page.locator("textarea").inputValue()), `${Date.now() - t} ms`);
  await page.waitForTimeout(1200);
  await shot("check");
  check(`${name}: the page is drawn`, await page.locator("canvas").evaluate((c) => new Set(c.getContext("2d").getImageData(0, 0, c.width, c.height).data).size > 5));
  check(`${name}: the check screen fits`, await wide());
  await page.getByLabel("Title").fill("كتاب التجربة");
  // a correction must reach the reader
  const box = page.locator("textarea");
  await box.fill(`# باب التصحيح\nذهب الولد إلى المدرسة.\n${await box.inputValue()}`);
  t = Date.now();
  await start.click();
  await page.locator("article h1").waitFor();
  await page.locator(".waiting").waitFor({ timeout: 5000 }).catch(() => {});
  await shot("waiting");
  await page.locator("[data-word]").first().waitFor({ timeout: 120000 });
  check(`${name}: the first chapter gets its tashkil`, /[\u064b-\u0652]/.test(await page.locator('[data-para="0"]').innerText()), `${Date.now() - t} ms, ${await page.locator('[data-para="0"]').innerText()}`);
  check(`${name}: the correction is there`, (await page.locator("article h1").innerText()) === "باب التصحيح");
  await page.locator('[data-para="0"] [data-word="3"]').click();
  await page.locator(".card .gloss").waitFor();
  check(`${name}: a word card opens`, (await page.locator(".card .gloss").innerText()).includes("school"), await page.locator(".card .gloss").innerText());
  await page.waitForTimeout(400);
  await shot("card");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Next chapter" }).click();
  await page.locator("[data-word]").first().waitFor({ timeout: 120000 });
  await shot("next");

  // offline, with everything kept: reading, and adding another text
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(800);
  await ctx.setOffline(true);
  await page.reload();
  await page.locator("[data-word]").first().waitFor();
  check(`${name}: reopens offline`, true);
  await page.getByRole("button", { name: "Books" }).click();
  await add(pdf);
  await start.waitFor({ timeout: 60000 });
  await page.waitForTimeout(500);
  check(`${name}: a PDF can be added offline`, await page.locator("canvas").isVisible());
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByText("Paste a text").click();
  await page.locator("textarea").fill("قرأ الطالب الكتاب الجديد في البيت.");
  await start.click();
  await page.locator("[data-word]").first().waitFor({ timeout: 60000 });
  check(`${name}: pasted text works offline`, true, await page.locator('[data-para="0"]').innerText());
  await page.getByRole("button", { name: "Books" }).click();
  await page.locator(".screen > .list > li").nth(1).waitFor();
  check(`${name}: two books on the shelf`, (await page.locator(".screen > .list > li").count()) === 2);
  await shot("books");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: /^Remove/ }).first().click();
  await page.waitForFunction(() => document.querySelectorAll(".screen > .list > li").length === 1);
  const own = await page.evaluate(() => new Promise((ok) => {
    const open = indexedDB.open("msa-muscle-2");
    open.onsuccess = () => (open.result.transaction("kv").objectStore("kv").getAllKeys().onsuccess = (e) => ok(e.target.result.filter((k) => k.startsWith("part:")).map((k) => k.split(":")[1])));
  }));
  check(`${name}: removing a book removes its text`, new Set(own).size === 1);
  check(`${name}: no errors`, errors.length === 0, [...new Set(errors)].join(" | ").slice(0, 600));
  await ctx.close();
}

try {
  await visit("computer", { viewport: { width: 1280, height: 800 } });
  await visit("phone", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
} finally {
  await browser.close();
  if (server) process.kill(-server.pid);
}
process.exit(failed ? 1 : 0);
