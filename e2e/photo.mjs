// Photographs two pages that lie askew on a table, and reads them in the built app. Usage: npm run build, then: node e2e/photo.mjs [folder for screenshots]
import { readFileSync } from "node:fs";
import { start as run } from "./start.mjs";

const shots = process.argv[2];
const font = readFileSync("node_modules/@fontsource/scheherazade-new/files/scheherazade-new-arabic-400-normal.woff2").toString("base64");
const paras = readFileSync("e2e/book.txt", "utf8").split(/\r?\n/).filter((l) => /^[\u0621-\u064a]/.test(l));
const TITLE = "كتاب الصور";
const bare = (s) => s.replace(/[\u064b-\u0652\u0670]/g, "");
const words = (s) => bare(s).replace(/[أإآ]/g, "ا").replace(/ى(?![\u0621-\u064a])/g, "ي").match(/[\u0621-\u064a]+/g) ?? [];

/** Page 1 has no tashkil, page 2 has all of it. */
const texts = [bare(paras.slice(0, 3).join("\n")).slice(0, 700), paras.slice(0, 3).join("\n").slice(0, 900)];
const LIES = ["perspective(3000px) rotateX(12deg) rotateZ(3deg)", "perspective(3000px) rotateY(-14deg) rotateZ(-4deg)"];

async function takePhotos(browser) {
  const page = await browser.newPage({ viewport: { width: 1100, height: 1466 }, deviceScaleFactor: 2 });
  const files = [];
  for (const [i, t] of texts.entries()) {
    await page.setContent(`<style>@font-face{font-family:S;src:url(data:font/woff2;base64,${font})}
      body{margin:0;height:1466px;background:#6b4a33;overflow:hidden}
      main{box-sizing:border-box;width:900px;height:1240px;margin:110px 100px;padding:70px;background:#f3eee2;color:#222;font:30px/2 S;direction:rtl;text-align:justify;transform:${LIES[i]}}
      i{position:fixed;inset:0;background:linear-gradient(115deg,transparent 45%,rgb(0 0 0/.5) 62%)}</style><main>${t.split("\n").map((p) => `<p>${p}</p>`).join("")}</main><i></i>`);
    await page.evaluate(() => document.fonts.ready);
    files.push({ name: `page${i + 1}.jpg`, mimeType: "image/jpeg", buffer: await page.screenshot({ type: "jpeg", quality: 85 }) });
  }
  await page.close();
  return files;
}

await run(4190, async ({ app, browser, check, name, options }) => {
  const [one, two] = await takePhotos(browser);
  const ctx = await browser.newContext(options);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && errors.push(m.text()));
  const shot = (n) => shots && page.screenshot({ path: `${shots}/${name}-${n}.png` });
  const button = (n, exact = false) => page.getByRole("button", { name: n, exact });
  const wide = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const right = async (i) => {
    const got = words(await page.locator("textarea").inputValue());
    const want = words(texts[i]);
    return want.filter((w) => got.includes(w)).length / want.length;
  };
  const line = (n = 0) => page.locator(".photo .edge").nth(n).getAttribute("d");
  const count = (n) => page.waitForFunction((n) => document.querySelectorAll(".shots li").length === n, n);

  await page.goto(app);
  await button("Photograph pages").click();
  await page.locator(".import").waitFor();
  const camera = page.locator("input[capture]");
  check(`${name}: the camera is offered on a phone only`, (await camera.count()) === (name === "phone" ? 1 : 0));
  await shot("photo-start");

  // the second page first, to put them in order afterwards
  const choose = page.locator('input[type="file"][multiple]');
  await (name === "phone" ? camera : choose).setInputFiles(two);
  await count(1);
  await choose.setInputFiles([one, { name: "bad.jpg", mimeType: "image/jpeg", buffer: Buffer.from("no picture") }]);
  await count(2);
  await page.getByText("One picture couldn't be opened").waitFor();
  check(`${name}: a broken picture is refused`, true);
  check(`${name}: the page is found in the photo`, (await line()) !== "M0 0L1 0L1 1L0 1z", await line());
  await shot("photo-list");
  check(`${name}: the list of photos fits`, await wide());

  await button("Photo 2").click();
  const edge = page.locator(".modal[open] .edge");
  const found = await edge.getAttribute("d");
  await page.waitForTimeout(300);
  await shot("photo-corners");
  const b = await page.locator(".corner").first().boundingBox();
  await page.mouse.move(b.x + 22, b.y + 22);
  await page.mouse.down();
  await page.mouse.move(b.x + 52, b.y + 62, { steps: 4 });
  await page.mouse.up();
  const dragged = await edge.getAttribute("d");
  check(`${name}: a corner can be dragged`, dragged !== found);
  for (let i = 0; i < 4; i++) {
    const was = await page.locator(".modal[open] img").getAttribute("src");
    await button("Turn").click();
    await page.waitForFunction((w) => document.querySelector(".modal[open] img").src !== w, was);
  }
  check(`${name}: four turns bring the photo back`, (await edge.getAttribute("d")) === found);
  await button("Earlier").click();
  await page.getByRole("heading", { name: "Photo 1 of 2" }).waitFor();
  await button("Done").click();

  const t = Date.now();
  await button("Read 2 pages").click();
  await page.locator("textarea").waitFor({ timeout: 90000 });
  const a = await right(0);
  check(`${name}: a page without tashkil is read, and comes first`, a > 0.85, `${Math.round(100 * a)}% of words, ${Date.now() - t} ms for both pages`);
  await page.waitForTimeout(700);
  await shot("photo-check");
  check(`${name}: the photo is beside the text`, await page.locator("canvas").evaluate((c) => new Set(c.getContext("2d").getImageData(0, 0, c.width, c.height).data).size > 5));
  check(`${name}: the check screen fits`, await wide());
  await button("Next").click();
  const c = await right(1);
  check(`${name}: a page with tashkil is read`, c > 0.7, `${Math.round(100 * c)}% of words`);

  await page.getByLabel("Title").fill(TITLE);
  await button("Start reading").click();
  await page.locator(".title-page").waitFor();
  check(`${name}: the book opens`, (await page.locator(".title-page").innerText()).includes(TITLE));
  check(`${name}: no errors`, errors.length === 0, [...new Set(errors)].join(" | ").slice(0, 600));
  await ctx.close();
});
