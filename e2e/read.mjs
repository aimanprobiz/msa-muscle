// Usage: npm run build, then: node e2e/read.mjs book.json [folder for screenshots]
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";

const [book, shots] = process.argv.slice(2);
const server = spawn("npx", ["vite", "preview", "--port", "4181", "--strictPort"], { stdio: "pipe", detached: true });
await new Promise((ok) => server.stdout.on("data", (d) => String(d).includes("4181") && ok()));
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome" });
let failed = 0;
const check = (name, ok, info = "") => { console.log(ok ? "ok  " : "FAIL", name, info); failed += !ok; };

async function visit(name, options) {
  const ctx = await browser.newContext(options);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  const shot = (n) => shots && page.screenshot({ path: `${shots}/${name}-${n}.png` });
  await page.goto("http://localhost:4181/");
  await page.getByText("Add a book file").waitFor();
  await shot("shelf");
  await page.setInputFiles("input[accept*=json]", { name: "x.json", mimeType: "application/json", buffer: Buffer.from("no") });
  check(`${name}: a wrong file is refused`, await page.getByRole("alert").innerText().then((t) => t.includes("prepared book")));
  await page.setInputFiles("input[accept*=json]", book);
  await page.locator("article h1").waitFor();
  await page.evaluate(() => document.fonts.ready);
  await shot("reader");
  const word = page.locator('[data-para="0"] [data-word="3"]');
  const withMarks = await word.innerText();
  await page.getByRole("switch").click();
  const without = await word.innerText();
  check(`${name}: the switch removes the tashkil`, /[\u064b-\u0652]/.test(withMarks) && !/[\u064b-\u0652]/.test(without), `${withMarks} / ${without}`);
  await shot("plain");
  await page.getByRole("switch").click();
  // a word low on the screen must stay visible above the card
  const low = page.locator('[data-para="1"] [data-word="19"]');
  await low.scrollIntoViewIfNeeded();
  await low.click();
  await page.locator(".card").waitFor();
  await page.waitForTimeout(600);
  await shot("card");
  const [w, c] = [await low.boundingBox(), await page.locator(".card").boundingBox()];
  const apart = w.y + w.height <= c.y + 1 || w.x >= c.x + c.width - 1;
  check(`${name}: the card doesn't cover the word`, apart, JSON.stringify([w, c].map((b) => [b.x, b.y, b.width, b.height].map(Math.round))));
  check(`${name}: nothing scrolls sideways`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await low.focus();
  await page.keyboard.press("ArrowLeft");
  check(`${name}: the arrow key moves to the next word`, (await page.locator('[aria-pressed="true"]').getAttribute("data-word")) === "20");
  await page.keyboard.press("Escape");
  check(`${name}: Escape closes the card`, (await page.locator(".card").count()) === 0);
  // the first word here built in five or more steps
  const data = JSON.parse(readFileSync(book, "utf8"));
  const para = data.chapters[0].paras.findIndex((p) => p.some((t) => data.entries[t[3]]?.steps?.length >= 5));
  const at = data.chapters[0].paras[para].findIndex((t) => data.entries[t[3]]?.steps?.length >= 5);
  const rich = page.locator(`[data-para="${para}"] [data-word="${at}"]`);
  await rich.click();
  await page.waitForTimeout(600);
  await shot("steps");
  const last = page.locator(".steps li").last().locator(".ar").first();
  check(`${name}: the steps end at the word on the page`, (await last.innerText()).replaceAll("\u200d", "").trim() === (await rich.innerText()).trim());
  await page.keyboard.press("Escape");
  await page.getByText("Contents and text").click();
  await shot("menu");
  await page.locator(".menu ol button").last().click();
  await page.locator('[data-para="4"]').scrollIntoViewIfNeeded();
  await page.evaluate(() => document.querySelector('[data-para="3"]').scrollIntoView());
  await page.waitForTimeout(500);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(500);
  await ctx.setOffline(true);
  await page.reload();
  await page.locator('[data-para="3"]').waitFor();
  await page.waitForTimeout(400);
  const top = await page.locator('[data-para="3"]').boundingBox();
  check(`${name}: reopens offline at the same place`, Math.abs(top.y - 80) < 60, `y=${Math.round(top.y)}`);
  await page.locator('[data-para="3"] [data-word="2"]').click();
  check(`${name}: word cards work offline`, await page.locator(".card .gloss").isVisible());
  check(`${name}: the Arabic font loads offline`, await page.evaluate(() => document.fonts.check('30px "Scheherazade New"', "ق")));
  await shot("offline");
  check(`${name}: no errors`, errors.length === 0, errors.join(" | "));
  await ctx.close();
}

try {
  await Promise.all([
    visit("phone", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }),
    visit("computer", { viewport: { width: 1280, height: 800 }, colorScheme: "dark" }),
  ]);
} finally {
  await browser.close();
  process.kill(-server.pid);
}
process.exit(failed ? 1 : 0);
