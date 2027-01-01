// Makes a PDF whose pages are pictures, and reads it in the built app. Usage: npm run build, then: node e2e/scan.mjs [folder for screenshots]
import { readFileSync } from "node:fs";
import { start as run } from "./start.mjs";

const shots = process.argv[2];
const font = readFileSync("node_modules/@fontsource/scheherazade-new/files/scheherazade-new-arabic-400-normal.woff2").toString("base64");
const paras = readFileSync("e2e/book.txt", "utf8").split(/\r?\n/).filter((l) => /^[\u0621-\u064a]/.test(l));
const TITLE = "كتاب التجربة";
const bare = (s) => s.replace(/[\u064b-\u0652\u0670]/g, "");
const words = (s) => bare(s).replace(/[أإآ]/g, "ا").replace(/ى(?![\u0621-\u064a])/g, "ي").match(/[\u0621-\u064a]+/g) ?? [];

/** Page 1 has no tashkil, page 2 has all of it. */
const texts = [bare(paras.slice(0, 3).join("\n")).slice(0, 700), paras.slice(0, 3).join("\n").slice(0, 900)];

async function makePdf(browser) {
  const page = await browser.newPage({ viewport: { width: 900, height: 1273 }, deviceScaleFactor: 2 });
  const pictures = [];
  for (const t of texts) {
    await page.setContent(`<style>@font-face{font-family:S;src:url(data:font/woff2;base64,${font})}body{margin:80px;font:30px/2 S;direction:rtl;text-align:justify;filter:blur(.4px)}</style>${t.split("\n").map((p) => `<p>${p}</p>`).join("")}`);
    await page.evaluate(() => document.fonts.ready);
    pictures.push((await page.screenshot()).toString("base64"));
  }
  await page.setContent(`<style>@page{size:900px 1273px;margin:0}body{margin:0}img{display:block;width:900px;height:1272px;break-after:page}</style>${pictures.map((p) => `<img src="data:image/png;base64,${p}">`).join("")}`);
  await page.waitForFunction(() => [...document.images].every((i) => i.complete));
  const pdf = await page.pdf({ width: "900px", height: "1273px", printBackground: true });
  await page.close();
  return { name: "scan.pdf", mimeType: "application/pdf", buffer: pdf };
}

await run(4189, async ({ app, browser, check, name, options }) => {
  const file = await makePdf(browser);
  const ctx = await browser.newContext(options);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && errors.push(m.text()));
  const shot = (n) => shots && page.screenshot({ path: `${shots}/${name}-${n}.png` });
  const button = (n) => page.getByRole("button", { name: n });
  const wide = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const right = async (i) => {
    const got = words(await page.locator("textarea").inputValue());
    const want = words(texts[i]);
    return want.filter((w) => got.includes(w)).length / want.length;
  };

  await page.goto(app);
  await page.setInputFiles('input[accept*="pdf"]', file);
  await page.getByRole("heading", { name: "Read this scan" }).waitFor();
  check(`${name}: a scan is noticed`, true);
  await page.waitForTimeout(500);
  await shot("scan-choose");
  check(`${name}: the choice of pages fits`, await wide());

  let t = Date.now();
  await button("Read 2 pages").click();
  await page.locator(".reading").waitFor();
  await shot("scan-reading");
  await button("Cancel").click();
  await button("Read 2 pages").waitFor();
  check(`${name}: reading can be cancelled`, true);

  t = Date.now();
  await button("Read 2 pages").click();
  await page.locator("textarea").waitFor({ timeout: 70000 });
  const a = await right(0);
  check(`${name}: a page without tashkil is read`, a > 0.85, `${Math.round(100 * a)}% of words, ${Date.now() - t} ms for both pages`);
  await page.waitForTimeout(500);
  await shot("scan-check");
  check(`${name}: the check screen fits`, await wide());
  await button("Next").click();
  const b = await right(1);
  check(`${name}: a page with tashkil is read`, b > 0.7, `${Math.round(100 * b)}% of words`);
  check(`${name}: doubtful words are listed`, await page.getByText("Check these words first").isVisible());

  await page.getByLabel("Title").fill(TITLE);
  await button("Start reading").click();
  await page.locator(".title-page").waitFor();
  check(`${name}: the book opens`, (await page.locator(".title-page").innerText()).includes(TITLE));
  check(`${name}: no errors`, errors.length === 0, [...new Set(errors)].join(" | ").slice(0, 600));
  await ctx.close();
});
