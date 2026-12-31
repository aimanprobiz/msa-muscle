// Pastes Quran text in the built app, and opens the cards of its words. Usage: npm run build, then:
// node e2e/quran.mjs [folder for screenshots]
import { start as run, still } from "./start.mjs";

const shots = process.argv[2];
const TEXT = "الٓمٓ ذَٰلِكَ ٱلْكِتَٰبُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى لِّلْمُتَّقِينَ أُو۟لَٰٓئِكَ عَلَىٰ هُدًى مِّن رَّبِّهِمْ ۖ وَأُو۟لَٰٓئِكَ هُمُ ٱلْمُفْلِحُونَ يَٰٓأَيُّهَا ٱلنَّاسُ ٱعْبُدُوا۟ رَبَّكُمُ";
/** Without the order of the marks on a letter, and which spaces may end a line. */
const same = (s) => s.normalize("NFC").replaceAll("\u00a0", " ").trim();

await run(4184, async ({ app, browser, check, name, options }) => {
  const ctx = await browser.newContext(options);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && errors.push(m.text()));
  const shot = (n) => shots && page.screenshot({ path: `${shots}/${name}-quran-${n}.png` });
  await page.goto(app);
  await page.getByText("Paste a text").click();
  await page.locator("textarea").fill(TEXT);
  await page.getByRole("button", { name: "Start reading" }).click();
  await page.locator(".title-page").waitFor();
  await page.getByRole("button", { name: "Contents" }).click();
  await page.locator(".contents .toc button").first().click();
  const para = page.locator('[data-para="0"]');
  await para.locator("[data-word]").first().waitFor({ timeout: 90000 });
  await still(page);
  check(`${name}: the page keeps the Quran's spelling`, same(await para.innerText()) === same(TEXT), await para.innerText());
  await shot("page");
  for (const [word, meaning] of [["أُو۟لَٰٓئِكَ", "those"], ["ٱلْكِتَٰبُ", "book"], ["ٱعْبُدُوا۟", "worship"]]) {
    await para.locator("[data-word]").getByText(word, { exact: true }).first().click();
    const gloss = await page.locator(".card .gloss").innerText();
    check(`${name}: ${word} is one word with its meaning`, gloss.toLowerCase().includes(meaning), gloss);
    if (meaning === "those") await shot("card");
    await page.keyboard.press("Escape");
    await page.locator(".card").waitFor({ state: "detached" });
  }
  check(`${name}: no errors`, errors.length === 0, [...new Set(errors)].join(" | ").slice(0, 600));
  await ctx.close();
});
