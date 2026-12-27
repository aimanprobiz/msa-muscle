// What the browser tests share. With APP=https://... they test that address instead of the local build.
import { spawn } from "node:child_process";
import { chromium } from "playwright-core";

export async function start(port, visit) {
  const app = process.env.APP ?? `http://localhost:${port}/`;
  const server = process.env.APP ? undefined : spawn("npx", ["vite", "preview", "--port", String(port), "--strictPort"], { stdio: "pipe", detached: true });
  if (server) await new Promise((ok) => server.stdout.on("data", (d) => String(d).includes(String(port)) && ok()));
  const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome" });
  let failed = 0;
  const check = (name, ok, info = "") => { console.log(ok ? "ok  " : "FAIL", name, info); failed += !ok; };
  try {
    await visit({ app, browser, check, name: "phone", options: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } });
    await visit({ app, browser, check, name: "computer", options: { viewport: { width: 1280, height: 800 }, colorScheme: "dark" } });
  } finally {
    await browser.close();
    if (server) process.kill(-server.pid);
  }
  process.exit(failed ? 1 : 0);
}

/** Words on the page that is open. The others are laid out beside it, out of sight. */
export const onPage = (page) => page.evaluate(() => {
  const s = document.querySelector(".sheets").getBoundingClientRect();
  return [...document.querySelectorAll(".flow [data-word]")].filter((w) => { const b = w.getBoundingClientRect(); return b.left >= s.left && b.right <= s.right; })
    .map((w) => [w.closest("[data-chapter]").dataset.chapter, w.closest("[data-para]").dataset.para, w.dataset.word].join());
});
export const wordAt = (page, at) => { const [c, p, w] = at.split(","); return page.locator(`.flow [data-chapter="${c}"] [data-para="${p}"] [data-word="${w}"]`); };
/** Where a word is. Playwright's own answer is wrong for a word that starts a page. */
export const boxOf = async (page, at) => {
  const w = wordAt(page, at);
  await w.waitFor();
  return w.evaluate((e) => { const { x, y, width, height } = e.getBoundingClientRect(); return { x, y, width, height }; });
};
export const tap = async (page, at) => {
  const b = await boxOf(page, at);
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
};
/** The leaf has turned and the pages are laid out. */
export const still = (page) => page.waitForTimeout(900);
