// Saves words from a sample, reviews them and restores a backup. Usage: npm run build, then: node e2e/review.mjs [folder for screenshots]
// With APP=https://... it tests that address instead of the local build.
import { spawn } from "node:child_process";
import { chromium } from "playwright-core";

const [shots] = process.argv.slice(2);
const app = process.env.APP ?? "http://localhost:4184/";
const server = process.env.APP ? undefined : spawn("npx", ["vite", "preview", "--port", "4184", "--strictPort"], { stdio: "pipe", detached: true });
if (server) await new Promise((ok) => server.stdout.on("data", (d) => String(d).includes("4184") && ok()));
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome" });
let failed = 0;
const check = (name, ok, info = "") => { console.log(ok ? "ok  " : "FAIL", name, info); failed += !ok; };

async function visit(name, options) {
  const ctx = await browser.newContext(options);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && errors.push(m.text()));
  const shot = async (n) => {
    if (shots) await page.screenshot({ path: `${shots}/${name}-${n}.png` });
    check(`${name}: ${n} fits the screen`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  };
  const tab = (n) => page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: n }).click();
  const button = (n) => page.getByRole("button", { name: n, exact: true });
  const word = (i) => page.locator(`[data-para="0"] [data-word="${i}"]`);

  await page.goto(app);
  await page.getByText("Sample readings").waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await shot("home");
  await tab("Review");
  check(`${name}: review explains itself when empty`, await page.getByText("You haven't saved any words yet").isVisible());
  await shot("review-empty");
  await tab("Books");

  await page.getByText("الفصول").click();
  await page.locator("article h1").waitFor();
  await word(1).click();
  await shot("card-unsaved");
  await page.keyboard.press("Escape");
  await tabFromBook();
  await page.getByText("Words you save while reading").waitFor();
  check(`${name}: opening a card saves nothing`, (await page.locator(".words > li").count()) === 0);
  await page.goBack();
  await page.goBack();
  await page.locator("article h1").waitFor();
  check(`${name}: the back button returns to the book`, true);
  for (const i of [6, 8, 18]) {
    await word(i).click();
    await button("Save").click();
    await button("Saved").waitFor();
  }
  await shot("card-saved");
  await button("Saved").click(); // changed my mind
  await button("Save").waitFor();
  await button("Save").click();
  await button("Saved").waitFor();
  await page.keyboard.press("Escape");
  await tabFromBook();
  await page.locator(".words > li").nth(2).waitFor();
  check(`${name}: three words are listed`, (await page.locator(".words > li").count()) === 3);
  await shot("words");
  await page.locator(".words .open").first().click();
  await page.waitForTimeout(200);
  await shot("words-open");
  await button("Remove this word").click();
  await button("Undo").click();
  await page.locator(".words .open").nth(2).waitFor();

  await tab("Review");
  await shot("review-start");
  await button("Start").click();
  const face = page.locator(".face");
  await page.locator(".review").waitFor();
  const first = await face.innerText();
  await shot("review-front");
  await page.keyboard.press("Space");
  await page.locator(".answer .gloss").waitFor();
  await shot("review-answer");
  await page.getByRole("button", { name: /^Forgot/ }).click();
  await button("Show answer").waitFor();
  const answer = async (n) => {
    await button("Show answer").click();
    await page.getByRole("button", { name: n }).click();
    await page.locator(".answer").waitFor({ state: "detached" });
  };
  check(`${name}: the next word comes`, (await face.innerText()) !== first);
  await answer(/^Knew it/);
  await answer(/^Hard/);
  check(`${name}: the forgotten word returns`, (await face.innerText()) === first);
  await answer(/^Knew it/);
  await page.getByText("Done for today").waitFor();
  check(`${name}: the end says when the next word comes`, await page.getByText("comes back tomorrow").isVisible());
  await shot("review-done");

  await tab("Words");
  const [file] = await Promise.all([page.waitForEvent("download"), button("Save a backup").click()]);
  const path = await file.path();
  const other = await browser.newContext(options);
  const page2 = await other.newPage();
  await page2.goto(`${app}#/words`);
  await page2.getByText("Restore a backup").waitFor();
  await page2.setInputFiles("input[type=file]", path);
  await page2.getByText("3 words restored").waitFor();
  check(`${name}: a backup brings the words to another device`, (await page2.locator(".words > li").count()) === 3);
  await other.close();

  // three days later, inside the sentence, without internet
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(1500);
  await ctx.setOffline(true);
  await page.clock.install({ time: Date.now() + 3 * 86_400_000 });
  await page.reload();
  await tab("Review");
  await page.getByText("3 words are ready").waitFor();
  await page.getByLabel("In its sentence").check();
  await button("Start").click();
  await page.locator(".face mark").waitFor();
  await shot("review-sentence");
  await button("Show answer").click();
  await shot("review-sentence-answer");
  check(`${name}: review works offline after three days`, await page.locator(".answer .gloss").isVisible());
  await page.getByRole("button", { name: "Stop" }).click();
  await tab("Books");
  await page.getByText("رياض الصالحين").click();
  await page.locator("article h1").waitFor();
  check(`${name}: another sample opens offline`, true);
  check(`${name}: no errors`, errors.length === 0, errors.join(" | "));
  await ctx.close();

  async function tabFromBook() {
    await page.getByRole("button", { name: "Books" }).click();
    await tab("Words");
  }
}

try {
  await Promise.all([
    visit("phone", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }),
    visit("computer", { viewport: { width: 1280, height: 800 } }),
  ]);
} finally {
  await browser.close();
  if (server) process.kill(-server.pid);
}
process.exit(failed ? 1 : 0);
