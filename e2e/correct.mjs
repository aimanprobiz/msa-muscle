// Corrects the tashkil and the meaning of words. Usage: npm run build, then: node e2e/correct.mjs [folder for screenshots]
import { start as run, still, wordAt } from "./start.mjs";

const shots = process.argv[2];

await run(4187, async ({ app, browser, check, name, options }) => {
  const ctx = await browser.newContext(options);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && errors.push(m.text()));
  const shot = (n) => shots && page.screenshot({ path: `${shots}/${name}-correct-${n}.png` });
  const button = (n) => page.getByRole("button", { name: n, exact: true });
  const card = page.locator(".card"), sheet = page.getByRole("dialog", { name: "Correct this word" });
  const word = (i) => wordAt(page, `0,0,${i}`);
  await page.goto(app);
  await page.getByText("Paste a text").click();
  await page.locator("textarea").fill("لَا تَسْتَعْجِلُ فِي الْأَمْرِ. قَالَ الرَّجُلُ كَلِمَةً. ثُمَّ قَالَ أُخْرَى.");
  await button("Start reading").click();
  await page.locator(".title-page").waitFor();
  await button("Contents").click();
  await page.locator(".contents .toc button").first().click();
  await word(1).waitFor({ timeout: 90000 });
  await still(page);

  // the vowel: the last letter is chosen already
  await word(1).click();
  await button("Save").click();
  await button("Saved").waitFor();
  await button("Correct this word").click();
  await sheet.getByRole("button", { name: "Sukun" }).click();
  await shot("vowel");
  check(`${name}: the sheet fits`, await page.evaluate(() => { const d = document.querySelector("dialog[open]"); return d.scrollWidth <= d.clientWidth && document.documentElement.scrollWidth <= innerWidth; }));
  await button("Save the correction").click();
  await sheet.waitFor({ state: "detached" });
  check(`${name}: the page shows the new vowel`, (await word(1).innerText()) === "تَسْتَعْجِلْ", await word(1).innerText());
  check(`${name}: the card says so`, await card.getByText("Corrected by you").isVisible());
  check(`${name}: the word is still saved`, await button("Saved").isVisible());
  await shot("card");

  // Escape closes the sheet and leaves the card
  await button("Corrected by you").click();
  await sheet.waitFor();
  await page.keyboard.press("Escape");
  await sheet.waitFor({ state: "detached" });
  check(`${name}: Escape leaves the card open`, await card.isVisible());
  await page.keyboard.press("Escape");
  await card.waitFor({ state: "detached" });

  // the meaning, everywhere
  await word(4).click();
  await button("Correct this word").click();
  await page.getByLabel("Meaning").fill("he said, my meaning");
  await sheet.getByRole("switch", { name: "Everywhere in this book" }).click();
  await button("Save the correction").click();
  await sheet.waitFor({ state: "detached" });
  await page.keyboard.press("Escape");
  await card.waitFor({ state: "detached" });
  await page.reload();
  await word(8).waitFor();
  await still(page);
  await word(8).click();
  check(`${name}: a meaning can change everywhere, and stays after a restart`, (await card.locator(".gloss").innerText()) === "he said, my meaning", await card.locator(".gloss").innerText());
  await button("Corrected by you").click();
  await button("Go back to what the book says").click();
  await sheet.waitFor({ state: "detached" });
  check(`${name}: a correction can be undone`, (await card.locator(".gloss").innerText()) !== "he said, my meaning" && (await button("Correct this word").isVisible()));
  check(`${name}: the other correction stays`, (await word(1).innerText()) === "تَسْتَعْجِلْ");
  await page.keyboard.press("Escape");
  await card.waitFor({ state: "detached" });
  await button("Home").click();
  await page.getByRole("link", { name: "Words" }).click();
  await page.locator(".words > li").first().waitFor();
  check(`${name}: the saved word follows the correction`, (await page.locator(".words > li").count()) === 1 && (await page.locator(".words > li").innerText()).includes("تَسْتَعْجِلْ"));
  check(`${name}: no errors`, errors.length === 0, [...new Set(errors)].join(" | ").slice(0, 600));
  await ctx.close();
});
