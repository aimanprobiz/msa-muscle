// Adds a PDF in the built app, and reads it. Usage: npm run build, then:
// node e2e/import.mjs text.pdf scan.pdf [folder for screenshots]
// With APP=https://... it tests that address instead of the local build.
import { start as run, still } from "./start.mjs";

const [pdf, scan, shots] = process.argv.slice(2);

await run(4182, async ({ app, browser, check, name, options }) => {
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
  await page.getByRole("heading", { name: "Read this scan" }).waitFor();
  check(`${name}: a scan is noticed`, true);
  await page.getByRole("button", { name: "Cancel" }).click();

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
  await page.locator(".title-page").waitFor();
  await page.getByRole("button", { name: "Next page" }).click();
  await page.getByRole("button", { name: "Contents" }).click();
  await page.locator(".contents .toc button").first().click();
  await page.locator(".waiting").waitFor({ timeout: 5000 }).catch(() => {});
  await shot("waiting");
  await page.locator("[data-word]").first().waitFor({ timeout: 120000 });
  check(`${name}: the first chapter gets its tashkil`, /[\u064b-\u0652]/.test(await page.locator('[data-para="0"]').innerText()), `${Date.now() - t} ms, ${await page.locator('[data-para="0"]').innerText()}`);
  check(`${name}: the correction is there`, (await page.locator(".flow h2").first().innerText()) === "باب التصحيح");
  await page.locator('[data-para="0"] [data-word="3"]').click();
  await page.locator(".card .gloss").waitFor();
  check(`${name}: a word card opens`, (await page.locator(".card .gloss").innerText()).includes("school"), await page.locator(".card .gloss").innerText());
  await page.waitForTimeout(400);
  await shot("card");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Contents" }).click();
  await page.getByRole("button", { name: "Next chapter" }).click();
  await page.locator('[data-chapter="1"] [data-word]').first().waitFor({ timeout: 120000 });
  await still(page);
  await shot("next");

  // offline, with everything kept: reading, and adding another text
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(800);
  await ctx.setOffline(true);
  await page.reload();
  await page.locator("[data-word]").first().waitFor();
  check(`${name}: reopens offline`, true);
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await add(pdf);
  await start.waitFor({ timeout: 60000 });
  await page.waitForTimeout(500);
  check(`${name}: a PDF can be added offline`, await page.locator("canvas").isVisible());
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Add a book", exact: true }).click();
  await page.getByText("Paste a text").click();
  await page.locator("textarea").fill("قرأ الطالب الكتاب الجديد في البيت.");
  await start.click();
  await page.locator(".title-page").waitFor();
  await page.getByRole("button", { name: "Contents" }).click();
  await page.locator(".contents .toc button").first().click();
  await page.locator("[data-word]").first().waitFor({ timeout: 60000 });
  check(`${name}: pasted text works offline`, true, await page.locator('[data-para="0"]').innerText());
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.locator(".books > li").first().waitFor();
  check(`${name}: two books on the shelf`, (await page.getByRole("button", { name: /^Options for/ }).count()) === 2);
  await shot("books");
  await page.getByRole("button", { name: /^Options for/ }).first().click();
  await page.getByRole("button", { name: "Remove from this device" }).click();
  await page.waitForFunction(() => document.querySelectorAll('[aria-label^="Options for"]').length === 1);
  const own = await page.evaluate(() => new Promise((ok) => {
    const open = indexedDB.open("msa-muscle-2");
    open.onsuccess = () => (open.result.transaction("kv").objectStore("kv").getAllKeys().onsuccess = (e) => ok(e.target.result.filter((k) => k.startsWith("part:")).map((k) => k.split(":")[1])));
  }));
  check(`${name}: removing a book removes its text`, new Set(own).size === 1);
  check(`${name}: no errors`, errors.length === 0, [...new Set(errors)].join(" | ").slice(0, 600));
  await ctx.close();
});
