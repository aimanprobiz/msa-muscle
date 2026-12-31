// Makes rough English for a pasted text on the device. Usage: npm run build, then: node e2e/rough.mjs [folder for screenshots]
import { start as run, still } from "./start.mjs";

const shots = process.argv[2];
const TEXT = ["# المدن", "تتوسع المدن الحديثة في توفير خدمات ذكية تسهل حياة السكان. ذهب الولد إلى المدرسة صباحا.", ...Array(45).fill("قرأ الطالب الكتاب في البيت، ثم كتب رسالة إلى صديقه. وصل القطار إلى المدينة في المساء، وكان الناس ينتظرون في المحطة."), "# السفر", "سافر أبي إلى مصر في الصيف."].join("\n");

await run(4191, async ({ app, browser, check, name, options }) => {
  const ctx = await browser.newContext(options);
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && errors.push(m.text()));
  const shot = (n) => shots && page.screenshot({ path: `${shots}/${name}-rough-${n}.png` });
  const button = (n) => page.getByRole("button", { name: n, exact: true });
  const english = page.locator(".english"), globe = page.locator(".globe").first();
  const reads = (what) => page.waitForFunction((w) => new RegExp(w, "i").test(document.querySelector(".english")?.innerText ?? ""), what, { timeout: 60000 });

  await page.goto(app);
  await page.getByText("Paste a text").waitFor();
  await shot("add");
  check(`${name}: adding says which books have full English`, await page.getByRole("heading", { name: "With only a rough English translation" }).isVisible());
  await page.getByText("Paste a text").click();
  await page.locator("textarea").fill(TEXT);
  await button("Start reading").click();
  await page.locator(".title-page").waitFor();
  await button("Contents").click();
  await page.locator(".contents .toc button").first().click();
  await page.locator('[data-para="1"] [data-word]').first().waitFor({ timeout: 90000 });
  await still(page);

  await globe.click();
  await button("Translate this book").waitFor();
  check(`${name}: the download is offered first`, (await english.innerText()).includes("Quran"));
  await shot("offer");
  let t = Date.now();
  await button("Translate this book").click();
  await reads("school");
  check(`${name}: the page is translated`, /cities/i.test(await english.innerText()), `${Date.now() - t} ms`);
  await page.waitForFunction(() => !/Translating this page/.test(document.querySelector(".english").innerText), undefined, { timeout: 60000 });
  check(`${name}: it says that it is rough`, /Warning: this translation can be wrong/.test(await english.innerText()) && !/by Claude/.test(await english.innerText()));
  await shot("page");
  await button("Copy this page's Arabic").click();
  await button("Copied").waitFor();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  check(`${name}: the page's Arabic can be copied`, copied.startsWith("المدن\n\nتتوسع المدن الحديثة") && copied.length < 1500, copied.slice(0, 40));
  const first = await english.innerText();
  await button("Next page").click();
  await reads("train|student");
  check(`${name}: the next page is in English too`, (await english.innerText()) !== first);
  await button("Previous page").click();
  await page.waitForTimeout(1500);

  // it stays on the device, and nothing of it is sent to the account
  const keys = () => page.evaluate(() => new Promise((ok) => { const q = indexedDB.open("msa-muscle-2"); q.onsuccess = () => { const r = q.result.transaction("kv").objectStore("kv").getAllKeys(); r.onsuccess = () => { q.result.close(); ok(r.result.map(String)); }; }; }));
  const stored = await keys();
  check(`${name}: it is kept, and not synced`, stored.some((k) => k.startsWith("rough:")) && !stored.some((k) => k.startsWith("dirty:rough")));
  await page.reload();
  await page.locator('[data-para="1"] [data-word]').first().waitFor();
  await still(page);
  await ctx.setOffline(true);
  await globe.click();
  await reads("school");
  check(`${name}: it opens again without internet`, true);
  check(`${name}: the next chapter isn't made yet`, !(await keys()).some((k) => /^rough:.*:1$/.test(k)));
  await button("Contents").click();
  t = Date.now();
  await page.locator(".contents .toc button").nth(1).click();
  await reads("Egypt");
  check(`${name}: another chapter is translated without internet`, true, `${Date.now() - t} ms`);
  await ctx.setOffline(false);
  await button("Home").click();
  await page.getByRole("button", { name: /^Options for/ }).click();
  await button("Remove from this device").click();
  await page.getByRole("heading", { name: "Welcome" }).waitFor();
  check(`${name}: removing the book removes its English`, !(await keys()).some((k) => k.startsWith("rough:")));
  check(`${name}: no errors`, errors.length === 0, [...new Set(errors)].join(" | ").slice(0, 600));
  await ctx.close();
});
